"""Persistence and worker operations for asynchronous document OCR."""

from hashlib import sha256
import json
import logging
import time
from typing import Any

from fastapi import HTTPException, status
import mysql.connector

from audit.service import record_clinical_event
from database import cursor_scope, transaction
from documents.operations import load_active_document, not_found, raise_unavailable
from documents.ocr_engine import TesseractOCREngine
from models import OCRExtraction, OCRResultCorrection


logger = logging.getLogger(__name__)


def enqueue_ocr(connection: Any, *, document_id: int, patient_id: int, user_id: int) -> dict:
    try:
        with cursor_scope(connection, dictionary=True) as cursor:
            with transaction(connection):
                document = load_active_document(
                    cursor,
                    document_id=document_id,
                    patient_id=patient_id,
                    for_update=True,
                )
                if not document:
                    raise not_found()
                cursor.execute(
                    "SELECT status FROM ocr_jobs WHERE document_id = %s",
                    (document_id,),
                )
                existing_job = cursor.fetchone()
                if existing_job:
                    return {"document_id": document_id, "status": document["status"]}
                if document["status"] != "uploaded":
                    raise HTTPException(status_code=409, detail="Documento não pode ser processado neste estado.")
                cursor.execute(
                    """INSERT INTO ocr_jobs (document_id, requested_by_user_id, status,
                       attempts, created_at, updated_at)
                       VALUES (%s, %s, 'queued', 0, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))""",
                    (document_id, user_id),
                )
                cursor.execute(
                    "UPDATE documents SET status_documento = 'processing' WHERE id_documento = %s",
                    (document_id,),
                )
                record_clinical_event(
                    cursor, actor_user_id=user_id, patient_id=patient_id,
                    action="document.ocr_queued", resource_type="document",
                    resource_id=document_id,
                    before_snapshot={"status": "uploaded"},
                    after_snapshot={"status": "processing"},
                )
        return {"document_id": document_id, "status": "processing"}
    except HTTPException:
        raise
    except mysql.connector.Error as error:
        raise_unavailable("Falha ao enfileirar processamento do documento", error)


def read_extraction(connection: Any, *, document_id: int, patient_id: int) -> dict:
    try:
        with cursor_scope(connection, dictionary=True) as cursor:
            document = load_active_document(cursor, document_id=document_id, patient_id=patient_id)
            if not document:
                raise not_found()
            cursor.execute(
                "SELECT draft_json FROM ocr_jobs WHERE document_id = %s",
                (document_id,),
            )
            job = cursor.fetchone()
        results = _load_results(job.get("draft_json") if job else None)
        return {"document_id": document_id, "status": document["status"], "results": results}
    except HTTPException:
        raise
    except mysql.connector.Error as error:
        raise_unavailable("Falha ao consultar extração", error)


def list_health_observations(connection: Any, *, patient_id: int) -> dict:
    try:
        with cursor_scope(connection, dictionary=True) as cursor:
            cursor.execute(
                """SELECT observation_id, analyte, value, unit, collected_on,
                          reference_range, source_status
                   FROM health_observations WHERE patient_id = %s
                   ORDER BY collected_on IS NULL, collected_on DESC,
                            created_at DESC, observation_id DESC""",
                (patient_id,),
            )
            return {"items": cursor.fetchall()}
    except mysql.connector.Error as error:
        raise_unavailable("Falha ao consultar resultados clínicos", error)


def correct_extraction(
    connection: Any,
    *, document_id: int, patient_id: int, user_id: int,
    corrections: list[OCRResultCorrection],
) -> dict:
    try:
        with cursor_scope(connection, dictionary=True) as cursor:
            with transaction(connection):
                document = load_active_document(
                    cursor, document_id=document_id, patient_id=patient_id, for_update=True,
                )
                if not document:
                    raise not_found()
                cursor.execute(
                    "SELECT draft_json, status FROM ocr_jobs WHERE document_id = %s FOR UPDATE",
                    (document_id,),
                )
                job = cursor.fetchone()
                if not job or job["status"] != "needs_review":
                    raise HTTPException(status_code=409, detail="Extração não está disponível para correção.")
                results = _load_results(job["draft_json"])
                by_id = {item["field_id"]: item for item in results}
                for correction in corrections:
                    item = by_id.get(correction.field_id)
                    if item is None:
                        raise HTTPException(status_code=422, detail="Campo de extração inválido.")
                    item.update(correction.model_dump(mode="json"))
                    item["original_value"] = item.get("original_value", item["value"])
                cursor.execute(
                    "UPDATE ocr_jobs SET draft_json = %s, updated_at = UTC_TIMESTAMP(6) WHERE document_id = %s",
                    (json.dumps(results, ensure_ascii=False), document_id),
                )
                record_clinical_event(
                    cursor, actor_user_id=user_id, patient_id=patient_id,
                    action="document.ocr_corrected", resource_type="document",
                    resource_id=document_id,
                    after_snapshot={"status": "needs_review", "corrected_fields": len(corrections)},
                )
        return {"document_id": document_id, "status": "needs_review", "results": results}
    except HTTPException:
        raise
    except mysql.connector.Error as error:
        raise_unavailable("Falha ao corrigir extração", error)


def confirm_extraction(connection: Any, *, document_id: int, patient_id: int, user_id: int) -> dict:
    try:
        with cursor_scope(connection, dictionary=True) as cursor:
            with transaction(connection):
                cursor.execute(
                    """SELECT d.status_documento AS status, j.status AS job_status, j.draft_json
                       FROM documents d JOIN ocr_jobs j ON j.document_id = d.id_documento
                       WHERE d.id_documento = %s AND d.patient_id = %s FOR UPDATE""",
                    (document_id, patient_id),
                )
                state = cursor.fetchone()
                if not state:
                    raise not_found()
                if state["job_status"] == "confirmed":
                    cursor.execute(
                        """SELECT observation_id, analyte, value, unit, collected_on,
                                  reference_range, source_status
                           FROM health_observations WHERE source_document_id = %s ORDER BY observation_id""",
                        (document_id,),
                    )
                    observations = cursor.fetchall()
                    return {"document_id": document_id, "status": "confirmed", "observations": observations}
                if state["status"] != "needs_review" or state["job_status"] != "needs_review":
                    raise HTTPException(status_code=409, detail="Extração não está pronta para confirmação.")
                results = [OCRExtraction.model_validate(item) for item in _load_results(state["draft_json"])]
                if any(not result.can_confirm for result in results):
                    raise HTTPException(status_code=422, detail="Revise os campos com baixa confiança antes de confirmar.")
                observations = []
                for result in results:
                    cursor.execute(
                        """INSERT INTO health_observations (
                           patient_id, source_document_id, source_field_id, analyte, value,
                           unit, collected_on, reference_range, source_status,
                           created_by_user_id, created_at)
                           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'available', %s, UTC_TIMESTAMP(6))
                           ON DUPLICATE KEY UPDATE observation_id = LAST_INSERT_ID(observation_id)""",
                        (patient_id, document_id, result.field_id, result.analyte,
                         result.value, result.unit, result.collected_on,
                         result.reference_range, user_id),
                    )
                    observations.append({
                        "observation_id": cursor.lastrowid,
                        "analyte": result.analyte,
                        "value": result.value,
                        "unit": result.unit,
                        "collected_on": result.collected_on,
                        "reference_range": result.reference_range,
                        "source_status": "available",
                    })
                cursor.execute(
                    "UPDATE ocr_jobs SET status = 'confirmed', updated_at = UTC_TIMESTAMP(6), finished_at = UTC_TIMESTAMP(6) WHERE document_id = %s",
                    (document_id,),
                )
                cursor.execute(
                    "UPDATE documents SET status_documento = 'confirmed' WHERE id_documento = %s",
                    (document_id,),
                )
                record_clinical_event(
                    cursor, actor_user_id=user_id, patient_id=patient_id,
                    action="document.ocr_confirmed", resource_type="document",
                    resource_id=document_id,
                    before_snapshot={"status": "needs_review"},
                    after_snapshot={"status": "confirmed", "observation_count": len(observations)},
                )
        return {"document_id": document_id, "status": "confirmed", "observations": observations}
    except HTTPException:
        raise
    except mysql.connector.Error as error:
        raise_unavailable("Falha ao confirmar extração", error)


def process_next_job(connection: Any, storage: Any, engine: Any | None = None) -> bool:
    engine = engine or TesseractOCREngine()
    job = None
    document = None
    try:
        with cursor_scope(connection, dictionary=True) as cursor:
            with transaction(connection):
                cursor.execute(
                    """SELECT job_id, document_id, requested_by_user_id
                       FROM ocr_jobs
                       WHERE status = 'queued'
                          OR (status = 'processing' AND processing_started_at <
                              UTC_TIMESTAMP(6) - INTERVAL 10 MINUTE)
                       ORDER BY created_at, job_id LIMIT 1 FOR UPDATE SKIP LOCKED"""
                )
                job = cursor.fetchone()
                if not job:
                    return False
                cursor.execute(
                    """UPDATE ocr_jobs SET status = 'processing', attempts = attempts + 1,
                       processing_started_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6)
                       WHERE job_id = %s""",
                    (job["job_id"],),
                )
                cursor.execute(
                    """SELECT id_documento AS document_id, patient_id, storage_key,
                              media_type, size_bytes, sha256, status_documento AS status
                       FROM documents WHERE id_documento = %s FOR UPDATE""",
                    (job["document_id"],),
                )
                document = cursor.fetchone()
        if not document or document["status"] != "processing":
            _finish_failed(connection, job, document, "document_unavailable")
            return True
        with storage.open(document["storage_key"]) as stored_file:
            content = stored_file.read()
        if len(content) != document["size_bytes"] or sha256(content).hexdigest() != document["sha256"]:
            raise ValueError("document_integrity_failed")
        output = engine.extract(content, document["media_type"])
        results = [OCRExtraction.model_validate(item) for item in output["results"]]
        with cursor_scope(connection, dictionary=True) as cursor:
            with transaction(connection):
                cursor.execute(
                    """UPDATE ocr_jobs SET status = 'needs_review', extracted_text = %s,
                       draft_json = %s, error_code = NULL, updated_at = UTC_TIMESTAMP(6),
                       finished_at = UTC_TIMESTAMP(6) WHERE job_id = %s AND status = 'processing'""",
                    (output["text"], json.dumps([r.model_dump(mode="json") for r in results]), job["job_id"]),
                )
                if cursor.rowcount == 0:
                    return True
                cursor.execute(
                    "UPDATE documents SET status_documento = 'needs_review' WHERE id_documento = %s AND status_documento = 'processing'",
                    (job["document_id"],),
                )
                record_clinical_event(
                    cursor, actor_user_id=None, patient_id=document["patient_id"],
                    actor_type="system", action="document.ocr_processed", resource_type="document",
                    resource_id=job["document_id"],
                    before_snapshot={"status": "processing"},
                    after_snapshot={"status": "needs_review", "result_count": len(results)},
                )
        return True
    except Exception as error:
        logger.error("Falha no processamento OCR do documento")
        _finish_failed(connection, job, document, _safe_error_code(error))
        return True


def _finish_failed(connection: Any, job: dict, document: dict | None, error_code: str) -> None:
    if not job:
        return
    try:
        with cursor_scope(connection, dictionary=True) as cursor:
            with transaction(connection):
                cursor.execute(
                    """UPDATE ocr_jobs SET status = 'failed', extracted_text = NULL,
                       draft_json = NULL, error_code = %s, updated_at = UTC_TIMESTAMP(6),
                       finished_at = UTC_TIMESTAMP(6) WHERE job_id = %s AND status = 'processing'""",
                    (error_code, job["job_id"]),
                )
                cursor.execute(
                    "UPDATE documents SET status_documento = 'failed' WHERE id_documento = %s AND status_documento = 'processing'",
                    (job["document_id"],),
                )
                if document:
                    record_clinical_event(
                        cursor, actor_user_id=None, patient_id=document["patient_id"],
                        actor_type="system", action="document.ocr_failed", resource_type="document",
                        resource_id=job["document_id"],
                        after_snapshot={"status": "failed", "error_code": error_code},
                    )
    except mysql.connector.Error:
        logger.error("Falha ao registrar erro de processamento OCR")


def _load_results(value: Any) -> list[dict]:
    if not value:
        return []
    return json.loads(value) if isinstance(value, str) else value


def _safe_error_code(error: Exception) -> str:
    if isinstance(error, ValueError) and str(error) in {
        "unsupported_media_type", "document_integrity_failed",
    }:
        return str(error)
    return "ocr_processing_failed"


def run_worker(
    connection_factory: Any,
    storage: Any,
    *,
    idle_seconds: float = 2.0,
    stop_event: Any | None = None,
) -> None:
    while stop_event is None or not stop_event.is_set():
        try:
            connection = connection_factory()
        except Exception:
            logger.error("Worker OCR sem conexão com o banco")
            if stop_event is not None:
                stop_event.wait(idle_seconds)
            else:
                time.sleep(idle_seconds)
            continue
        try:
            worked = process_next_job(connection, storage)
        finally:
            connection.close()
        if not worked:
            if stop_event is not None:
                stop_event.wait(idle_seconds)
            else:
                time.sleep(idle_seconds)

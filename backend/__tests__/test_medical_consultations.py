from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
from uuid import uuid4

import pytest
from pydantic import ValidationError
from fastapi import HTTPException

from models import ConsultationCreate
from medical.router import create_medical_consultation, list_medical_consultations
from test_medical_area import MedicalConnection, patient_row
from pagination import PageRequest
from database import create_connection
from database_admin import seed_database
from database_config import DatabaseSettings, create_database_engine
from migration_service import upgrade_database


def valid_consultation():
    return {
        "occurred_at": datetime.now(timezone.utc) - timedelta(hours=1),
        "chief_complaint": "Dor de cabeça",
        "assessment": "Exame clínico sem sinais de alarme",
        "conduct": "Orientações de hidratação",
        "follow_up_plan": "Retorno em sete dias",
    }


def test_consultation_schema_trims_fields_and_rejects_blank_and_future_date():
    payload = valid_consultation()
    payload["chief_complaint"] = "  Dor de cabeça  "
    assert ConsultationCreate.model_validate(payload).chief_complaint == "Dor de cabeça"

    payload["chief_complaint"] = "   "
    with pytest.raises(ValidationError):
        ConsultationCreate.model_validate(payload)

    payload = valid_consultation()
    payload["occurred_at"] = datetime.now(timezone.utc) + timedelta(days=1)
    with pytest.raises(ValidationError):
        ConsultationCreate.model_validate(payload)


def test_unauthorized_consultation_does_not_read_or_write_clinical_rows():
    connection = MedicalConnection(fetchone_result=None)
    with pytest.raises(HTTPException) as error:
        list_medical_consultations(10, PageRequest(1, 20, None),
                                   {"doctor_id": 3, "user_id": 8}, connection)
    assert error.value.status_code == 403
    assert not any("medical_consultations" in statement for statement, _ in connection.executed)

    connection = MedicalConnection(fetchone_result=None)
    with pytest.raises(HTTPException) as error:
        create_medical_consultation(
            10, ConsultationCreate.model_validate(valid_consultation()),
            {"doctor_id": 3, "user_id": 8}, connection,
        )
    assert error.value.status_code == 403
    assert not any("medical_consultations" in statement for statement, _ in connection.executed)


def test_creating_consultation_commits_record_and_sanitized_audit_together():
    connection = MedicalConnection(fetchone_results=[patient_row(), {"display_name": "Dra. Ana"}])
    payload = ConsultationCreate.model_validate(valid_consultation())
    created = create_medical_consultation(10, payload, {"doctor_id": 3, "user_id": 8}, connection)
    assert created["consultation_id"] == 21
    assert created["doctor_name"] == "Dra. Ana"
    assert connection.commits == 1
    assert any("INSERT INTO medical_consultations" in statement for statement, _ in connection.executed)
    audits = [(statement, params) for statement, params in connection.executed
              if "INSERT INTO clinical_audit_events" in statement]
    assert len(audits) == 1
    assert audits[0][1][3] == "medical.consultation_created"
    assert "Dor de cabeça" not in str(audits[0][1])


def test_failed_audit_rolls_back_consultation():
    connection = MedicalConnection(
        fetchone_results=[patient_row(), {"display_name": "Dra. Ana"}],
        fail_audit=True,
    )
    with pytest.raises(HTTPException) as error:
        create_medical_consultation(
            10, ConsultationCreate.model_validate(valid_consultation()),
            {"doctor_id": 3, "user_id": 8}, connection,
        )
    assert error.value.status_code == 503
    assert connection.commits == 0
    assert connection.rollbacks == 1


def test_consultations_are_scoped_to_patient_and_paginated():
    occurred_at = datetime(2026, 10, 10, 12, 0)
    row = {
        "consultation_id": 21, "patient_id": 10, "doctor_user_id": 8,
        "doctor_name": "Dra. Ana", "occurred_at": occurred_at,
        "chief_complaint": "Dor de cabeça", "assessment": "Sem sinais de alarme",
        "conduct": "Hidratação", "follow_up_plan": "Retorno em sete dias",
    }
    connection = MedicalConnection(
        fetchone_results=[patient_row(), {"total": 25}],
        fetchall_results=[[row]],
    )
    result = list_medical_consultations(
        10, PageRequest(2, 10, "Dor"), {"doctor_id": 3, "user_id": 8}, connection,
    )
    assert result["total"] == 25
    assert result["has_next"] is True
    assert result["items"][0]["occurred_at"].tzinfo == timezone.utc
    queries = [(sql, params) for sql, params in connection.executed if "medical_consultations c" in sql]
    assert len(queries) == 2
    assert all("c.patient_id = %s" in sql for sql, _ in queries)
    assert queries[1][1] == (10, "%Dor%", "%Dor%", 10, 10)


@pytest.mark.skipif(
    os.getenv("RUN_DB_INTEGRATION") != "1",
    reason="Requer MySQL real com RUN_DB_INTEGRATION=1",
)
def test_consultation_create_list_and_audit_in_mysql():
    project_root = Path(__file__).resolve().parents[2]
    database_name = f"dus_consultation_test_{uuid4().hex[:12]}"
    settings = DatabaseSettings(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "3307")),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", "root"),
        database=database_name,
    )
    admin_engine = create_database_engine(settings, include_database=False)
    with admin_engine.begin() as connection:
        connection.exec_driver_sql(f"CREATE DATABASE `{database_name}` CHARACTER SET utf8mb4")
    engine = create_database_engine(settings)
    try:
        upgrade_database(engine, project_root / "db" / "alembic.ini")
        seed_database(engine, project_root / "db" / "seeds" / "development.sql", app_env="development")
        with engine.connect() as connection:
            doctor = dict(connection.exec_driver_sql(
                """SELECT d.doctor_id, d.user_id FROM doctors d
                   JOIN users u ON u.user_id = d.user_id
                   WHERE u.email = 'helena.costa@email.com'"""
            ).mappings().one())
            patient_id = connection.exec_driver_sql(
                """SELECT p.patient_id FROM patients p
                   JOIN users u ON u.user_id = p.user_id
                   WHERE u.email = 'carlos.silva@email.com'"""
            ).scalar_one()
        app_connection = create_connection(settings)
        try:
            created = create_medical_consultation(
                patient_id, ConsultationCreate.model_validate(valid_consultation()),
                doctor, app_connection,
            )
            listed = list_medical_consultations(
                patient_id, PageRequest(1, 20, None), doctor, app_connection,
            )
        finally:
            app_connection.close()
        assert listed["total"] == 1
        assert listed["items"][0]["consultation_id"] == created["consultation_id"]
        assert listed["items"][0]["doctor_name"] == "Dra. Helena Costa"
        with engine.connect() as connection:
            audits = connection.exec_driver_sql(
                "SELECT COUNT(*) FROM clinical_audit_events WHERE action = %s AND resource_id = %s",
                ("medical.consultation_created", created["consultation_id"]),
            ).scalar_one()
        assert audits == 1
    finally:
        engine.dispose()
        with admin_engine.begin() as connection:
            connection.exec_driver_sql(f"DROP DATABASE IF EXISTS `{database_name}`")
        admin_engine.dispose()

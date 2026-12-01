from datetime import date
from decimal import Decimal

import pytest
from pydantic import ValidationError
from httpx import ASGITransport, AsyncClient

from models import OCRExtraction, OCRResultCorrection, HealthObservation
from documents.ocr_engine import extract_quantitative_results
from auth.dependencies import require_adult
from database import get_connection
from config import AppSettings
from main import create_app
import documents.router as document_router


def test_ocr_result_requires_quantitative_value_and_unit():
    result = OCRExtraction.model_validate({
        "field_id": "f1",
        "analyte": "Glicemia",
        "value": "98.0",
        "unit": "mg/dL",
        "collected_on": "2026-11-30",
        "reference_range": "70–99 mg/dL",
        "confidence": 0.92,
        "reviewed": False,
    })

    assert result.value == Decimal("98.0")
    assert result.collected_on == date(2026, 11, 30)


def test_ocr_result_rejects_confidence_outside_unit_interval():
    with pytest.raises(ValidationError):
        OCRExtraction.model_validate({
            "analyte": "Glicemia", "value": 98, "unit": "mg/dL",
            "confidence": 1.1,
        })


def test_low_confidence_result_must_be_marked_reviewed_before_confirmation():
    low = OCRExtraction.model_validate({
        "field_id": "f1",
        "analyte": "Glicemia", "value": 98, "unit": "mg/dL",
        "confidence": 0.89,
    })
    assert not low.can_confirm

    reviewed = low.model_copy(update={"reviewed": True})
    assert reviewed.can_confirm


def test_correction_does_not_accept_confidence_or_patient_identity():
    with pytest.raises(ValidationError):
        OCRResultCorrection.model_validate({"field_id": "f1", "value": 98, "patient_id": 99})


def test_correction_rejects_empty_analyte_or_unit():
    with pytest.raises(ValidationError):
        OCRResultCorrection.model_validate({
            "field_id": "f1", "analyte": "Glicemia", "value": 98, "unit": "   ",
        })


def test_confirmed_observation_carries_source_removal_state():
    observation = HealthObservation(
        observation_id=1,
        analyte="Glicemia",
        value=Decimal("98"),
        unit="mg/dL",
        collected_on=None,
        reference_range=None,
        source_status="removed",
    )
    assert observation.source_status == "removed"


def test_extracts_quantitative_result_without_interpreting_reference_range():
    result = extract_quantitative_results([
        {"text": "Glicemia 98 mg/dL 70-99", "confidence": 94, "page": 1, "line": 2},
        {"text": "Paciente: Maria", "confidence": 99, "page": 1, "line": 3},
    ])[0]

    assert result["analyte"] == "Glicemia"
    assert result["value"] == "98"
    assert result["unit"] == "mg/dL"
    assert result["reference_range"] == "70-99"
    assert result["confidence"] == 0.94


@pytest.mark.anyio
async def test_only_document_owner_can_enqueue_ocr(monkeypatch):
    calls = []
    monkeypatch.setattr(document_router, "enqueue_ocr", lambda *args, **kwargs: calls.append(kwargs) or {
        "document_id": kwargs["document_id"], "status": "processing",
    })
    app = create_app(settings=AppSettings.from_mapping({}))
    app.dependency_overrides[require_adult] = lambda: {"patient_id": 10, "user_id": 2}
    app.dependency_overrides[get_connection] = lambda: object()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post("/me/documents/41/extraction")

    assert response.status_code == 202
    assert calls == [{"document_id": 41, "patient_id": 10, "user_id": 2}]


@pytest.mark.anyio
async def test_guardian_context_cannot_enqueue_ocr(monkeypatch):
    calls = []
    monkeypatch.setattr(document_router, "enqueue_ocr", lambda *args, **kwargs: calls.append(kwargs))
    app = create_app(settings=AppSettings.from_mapping({}))
    app.dependency_overrides[require_adult] = lambda: {
        "patient_id": 10, "user_id": 2, "acting_guardian": True,
    }
    app.dependency_overrides[get_connection] = lambda: object()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post("/me/documents/41/extraction")

    assert response.status_code == 403
    assert calls == []


@pytest.mark.anyio
async def test_patient_can_list_confirmed_observations(monkeypatch):
    expected = [{
        "observation_id": 1, "analyte": "Glicemia", "value": "98.5",
        "unit": "mg/dL", "collected_on": None, "reference_range": None,
        "source_status": "removed",
    }]
    monkeypatch.setattr(document_router, "list_health_observations", lambda *args, **kwargs: {"items": expected})
    app = create_app(settings=AppSettings.from_mapping({}))
    app.dependency_overrides[require_adult] = lambda: {"patient_id": 10, "user_id": 2}
    app.dependency_overrides[get_connection] = lambda: object()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/me/observations")

    assert response.status_code == 200
    assert response.json() == {"items": expected}

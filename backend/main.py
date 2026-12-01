from functools import partial
import os
from contextlib import asynccontextmanager
from threading import Event, Thread

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from admin.router import router as admin_router
from alerts.router import router as alerts_router
from auth.google import GoogleIdentityVerifier, build_google_identity_verifier
from auth.router import router as auth_router
from care.router import router as care_router
from config import AppSettings
from database import ConnectionFactory, create_connection
from documents.router import observations_router, router as documents_router
from documents.ocr import run_worker
from documents.storage import DocumentStorage, LocalDocumentStorage
from markers.router import router as markers_router
from medical.router import router as medical_router
from patients.router import router as patients_router
from shares.router import router as shares_router
from vaccines.router import router as vaccines_router


def create_app(
    settings: AppSettings | None = None,
    connection_factory: ConnectionFactory | None = None,
    google_identity_verifier: GoogleIdentityVerifier | None = None,
    document_storage: DocumentStorage | None = None,
    start_ocr_worker: bool = False,
) -> FastAPI:
    settings = settings or AppSettings.from_mapping(os.environ)
    connection_factory = connection_factory or partial(
        create_connection,
        settings.database,
    )

    @asynccontextmanager
    async def lifespan(_application):
        if not start_ocr_worker:
            yield
            return
        stop_event = Event()
        worker = Thread(
            target=run_worker,
            args=(connection_factory, application.state.document_storage),
            kwargs={"stop_event": stop_event},
            name="health-document-ocr",
            daemon=True,
        )
        worker.start()
        try:
            yield
        finally:
            stop_event.set()
            worker.join(timeout=5)

    application = FastAPI(title="Documento Unificado de Saúde", lifespan=lifespan)
    application.state.settings = settings
    application.state.connection_factory = connection_factory
    application.state.document_storage = (
        document_storage
        if document_storage is not None
        else LocalDocumentStorage(settings.document_storage_root)
    )
    if google_identity_verifier is not None:
        application.state.google_identity_verifier = google_identity_verifier
    elif settings.google_auth_enabled:
        if not settings.google_client_id:
            raise ValueError(
                "GOOGLE_CLIENT_ID é obrigatório quando Google Auth está habilitado."
            )
        application.state.google_identity_verifier = build_google_identity_verifier(
            settings.google_client_id
        )
    else:
        application.state.google_identity_verifier = None
    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-Share-Token", "X-Acting-Patient"],
    )
    application.include_router(auth_router)
    application.include_router(admin_router)
    application.include_router(care_router)
    application.include_router(patients_router)
    application.include_router(vaccines_router)
    application.include_router(alerts_router)
    application.include_router(documents_router)
    application.include_router(observations_router)
    application.include_router(markers_router)
    application.include_router(medical_router)
    application.include_router(shares_router)
    return application


app = create_app(start_ocr_worker=True)

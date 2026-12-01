"""Adiciona processamento OCR e resultados quantitativos confirmados.

Revision ID: 0017
Revises: 0016
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql


revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "ocr_jobs",
        sa.Column("job_id", sa.BigInteger(), autoincrement=True, primary_key=True),
        sa.Column("document_id", sa.Integer(), nullable=False),
        sa.Column("requested_by_user_id", sa.BigInteger(), nullable=False),
        sa.Column(
            "status",
            mysql.ENUM("queued", "processing", "needs_review", "confirmed", "failed", "cancelled"),
            nullable=False,
            server_default="queued",
        ),
        sa.Column("attempts", sa.SmallInteger(), nullable=False, server_default="0"),
        sa.Column("processing_started_at", mysql.DATETIME(fsp=6), nullable=True),
        sa.Column("extracted_text", mysql.MEDIUMTEXT(), nullable=True),
        sa.Column("draft_json", mysql.JSON(), nullable=True),
        sa.Column("error_code", sa.String(64), nullable=True),
        sa.Column("created_at", mysql.DATETIME(fsp=6), nullable=False),
        sa.Column("updated_at", mysql.DATETIME(fsp=6), nullable=False),
        sa.Column("finished_at", mysql.DATETIME(fsp=6), nullable=True),
        sa.UniqueConstraint("document_id", name="uq_ocr_jobs_document"),
        sa.ForeignKeyConstraint(
            ["document_id"], ["documents.id_documento"],
            name="fk_ocr_jobs_document", ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["requested_by_user_id"], ["users.user_id"],
            name="fk_ocr_jobs_requester", ondelete="RESTRICT",
        ),
        sa.CheckConstraint("attempts >= 0", name="ck_ocr_jobs_attempts"),
    )
    op.create_index("idx_ocr_jobs_status_created", "ocr_jobs", ["status", "created_at", "job_id"])

    op.create_table(
        "health_observations",
        sa.Column("observation_id", sa.BigInteger(), autoincrement=True, primary_key=True),
        sa.Column("patient_id", sa.BigInteger(), nullable=False),
        sa.Column("source_document_id", sa.Integer(), nullable=True),
        sa.Column("source_field_id", sa.String(64), nullable=True),
        sa.Column("analyte", sa.String(120), nullable=False),
        sa.Column("value", sa.Numeric(14, 4), nullable=False),
        sa.Column("unit", sa.String(40), nullable=False),
        sa.Column("collected_on", sa.Date(), nullable=True),
        sa.Column("reference_range", sa.String(120), nullable=True),
        sa.Column("source_status", mysql.ENUM("available", "removed"), nullable=False, server_default="available"),
        sa.Column("created_by_user_id", sa.BigInteger(), nullable=False),
        sa.Column("created_at", mysql.DATETIME(fsp=6), nullable=False),
        sa.UniqueConstraint("source_document_id", "source_field_id", name="uq_health_observations_document_field"),
        sa.ForeignKeyConstraint(["patient_id"], ["patients.patient_id"], name="fk_health_observations_patient", ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["source_document_id"], ["documents.id_documento"], name="fk_health_observations_document", ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.user_id"], name="fk_health_observations_creator", ondelete="RESTRICT"),
        sa.CheckConstraint("CHAR_LENGTH(TRIM(analyte)) > 0", name="ck_health_observations_analyte"),
        sa.CheckConstraint("CHAR_LENGTH(TRIM(unit)) > 0", name="ck_health_observations_unit"),
    )
    op.create_index("idx_health_observations_patient_date", "health_observations", ["patient_id", "collected_on", "observation_id"])


def downgrade() -> None:
    raise NotImplementedError("Migrações são forward-only")

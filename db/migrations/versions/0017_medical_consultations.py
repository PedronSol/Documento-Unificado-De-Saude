"""Registra consultas clínicas por paciente e médico autorizado.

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
        "medical_consultations",
        sa.Column("consultation_id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("patient_id", sa.BigInteger(), nullable=False),
        sa.Column("doctor_user_id", sa.BigInteger(), nullable=False),
        sa.Column("occurred_at", mysql.DATETIME(fsp=6), nullable=False),
        sa.Column("chief_complaint", sa.Text(), nullable=False),
        sa.Column("assessment", sa.Text(), nullable=False),
        sa.Column("conduct", sa.Text(), nullable=False),
        sa.Column("follow_up_plan", sa.Text(), nullable=False),
        sa.ForeignKeyConstraint(["patient_id"], ["patients.patient_id"], name="fk_consultations_patient", ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["doctor_user_id"], ["users.user_id"], name="fk_consultations_doctor", ondelete="RESTRICT"),
        sa.Index("ix_consultations_patient_time", "patient_id", "occurred_at", "consultation_id"),
    )


def downgrade() -> None:
    raise NotImplementedError("Migrações são forward-only")

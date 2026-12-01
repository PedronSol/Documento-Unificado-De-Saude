"use client";

import Link from "next/link";
import ArrowLeft from "lucide-react/dist/esm/icons/arrow-left";
import ShieldCheck from "lucide-react/dist/esm/icons/shield-check";
import Syringe from "lucide-react/dist/esm/icons/syringe";
import Check from "lucide-react/dist/esm/icons/check";
import Clock3 from "lucide-react/dist/esm/icons/clock-3";
import CircleAlert from "lucide-react/dist/esm/icons/circle-alert";

import { MedicalAlerts } from "@/components/alerts/medical-alerts";
import { DigitalDocuments } from "@/components/documents/digital-documents";
import { HealthMarkers } from "@/components/markers/health-markers";
import { UserAvatar } from "@/components/identity/user-avatar";
import { MedicalBloodType } from "@/components/medical/medical-blood-type";
import { formatDate, HEALTH_STATUS } from "@/components/medical/medical-format";
import { ProvisionalActions } from "@/components/medical/provisional-actions";
import { ConsultationHistory } from "@/components/medical/consultation-history";
import { ClinicalSectionNavigation } from "@/components/ui/clinical-section-navigation";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useApiResource } from "@/hooks/use-api-resource";
import { usePaginatedList } from "@/hooks/use-paginated-list";
import { parsePatientId } from "@/lib/areas";


const RECORD_ERROR = "Não foi possível carregar o prontuário.";
const DOCUMENTS_ERROR = "Não foi possível carregar os documentos deste paciente.";


function MedicalRecord({
  documents,
  onPatientUpdated,
  onUnauthenticated,
  record,
}) {
  const patient = record.patient;

  return (
    <div className="medical-record">
      <Link className="medical-back" href="/medical">
        <ArrowLeft aria-hidden="true" size={17} />
        Voltar para pacientes
      </Link>

      <section className="medical-record-hero" aria-labelledby="medical-patient-name">
        <div className="medical-record-index" aria-hidden="true">
          #{String(patient.patient_id).padStart(4, "0")}
        </div>
        <div className="medical-record-person">
          <UserAvatar
            name={patient.preferred_name}
            src={patient.avatar_url}
            className="medical-record-avatar"
          />
          <div>
            <p className="eyebrow">Prontuário longitudinal</p>
            <h1 id="medical-patient-name">{patient.full_name}</h1>
            <p>{patient.preferred_name} · {patient.age} anos</p>
          </div>
        </div>
        <dl className="medical-vitals">
          <MedicalBloodType
            patient={patient}
            onPatientUpdated={onPatientUpdated}
            onUnauthenticated={onUnauthenticated}
          />
          <div>
            <dt>Situação</dt>
            <dd>{HEALTH_STATUS[patient.health_status]}</dd>
          </div>
          <div>
            <dt>Escopo</dt>
            <dd>Grupo ativo</dd>
          </div>
        </dl>
      </section>

      <ClinicalSectionNavigation label="Seções do prontuário" sections={[
        { id: "alerts", label: "Alertas médicos", scrollable: true, content: <section className="medical-alerts-section" aria-labelledby="medical-alerts-title">
        <header>
          <div>
            <p className="eyebrow">Segurança clínica</p>
            <h2 id="medical-alerts-title">Alertas médicos</h2>
          </div>
          <span>{record.alerts.length.toString().padStart(2, "0")}</span>
        </header>
        <MedicalAlerts
          alerts={record.alerts}
          withHeader={false}
          emptyText="Nenhum alerta médico registrado."
        />
      </section> },

        ...(patient.account_status === "provisional" ? [{ id: "registration", label: "Cadastro", content: (
        <ProvisionalActions
          patient={patient}
          onPatientUpdated={onPatientUpdated}
          onUnauthenticated={onUnauthenticated}
        />
        ) }] : []),

        { id: "vaccines", label: "Vacinação", scrollable: true, content: <section className="medical-vaccine-section" aria-labelledby="medical-vaccines-title">
        <header>
          <div>
            <p className="eyebrow">Linha do tempo preventiva</p>
            <h2 id="medical-vaccines-title">Vacinação</h2>
          </div>
          <span>{record.vaccines.length.toString().padStart(2, "0")}</span>
        </header>
        {record.vaccines.length === 0 ? (
          <div className="medical-inline-empty">
            <Syringe aria-hidden="true" size={20} />
            Nenhuma vacina registrada.
          </div>
        ) : (
          <div className="medical-vaccine-grid">
            {record.vaccines.map((vaccine) => (
              <Card key={vaccine.vaccine_id} role="article">
                <Syringe aria-hidden="true" size={18} />
                <div>
                  <h3>{vaccine.name}</h3>
                  <p>{vaccine.dose}</p>
                  <Badge className="medical-vaccine-status" data-status={vaccine.status}>
                    {vaccine.status === "applied" ? <Check aria-hidden="true" size={14} />
                      : vaccine.status === "pending" ? <Clock3 aria-hidden="true" size={14} />
                        : <CircleAlert aria-hidden="true" size={14} />}
                    {{ applied: "Aplicada", pending: "Pendente", overdue: "Atrasada" }[vaccine.status]}
                  </Badge>
                </div>
                <time dateTime={vaccine.administered_on || undefined}>
                  {formatDate(vaccine.administered_on)}
                </time>
              </Card>
            ))}
          </div>
        )}
      </section> },

        { id: "documents", label: "Documentos", scrollable: true, content: <DigitalDocuments
        basePath={`/medical/patients/${patient.patient_id}/documents`}
        list={documents}
        viewer="doctor"
        retryLabel="Tentar novamente"
        loadingText="Carregando documentos autorizados…"
        onUnauthenticated={onUnauthenticated}
      /> },

        { id: "markers", label: "Marcadores", scrollable: true, content: <HealthMarkers
        key={patient.patient_id}
        basePath={`/medical/patients/${patient.patient_id}/markers`}
        initialActive={record.markers.active}
        initialRemoved={record.markers.removed}
        isAdult={patient.age >= 18}
        onUnauthenticated={onUnauthenticated}
        variant="medical"
      /> },
        { id: "consultations", label: "Consultas", content: <ConsultationHistory
          patientId={patient.patient_id}
          onUnauthenticated={onUnauthenticated}
        /> },
      ]} />
    </div>
  );
}

function RecordState({ title, message }) {
  return (
    <main className="doctor-main medical-center-state">
      <ShieldCheck aria-hidden="true" size={34} />
      <p className="eyebrow">Fronteira de autorização</p>
      <h1>{title}</h1>
      <p>{message}</p>
      <Link className="medical-center-action" href="/medical">
        Voltar para pacientes
      </Link>
    </main>
  );
}

const NOT_FOUND = {
  title: "Paciente não encontrado.",
  message: "Verifique o endereço ou volte à lista de pacientes.",
};


// Loads one authorized record by route id. The backend decides access; the
// view only maps 403/404 to their states and never keeps another patient.
export function MedicalRecordView({ patientId: rawPatientId, onUnauthenticated }) {
  const patientId = parsePatientId(rawPatientId);
  const basePath = patientId === null ? null : `/medical/patients/${patientId}`;
  const recordResource = useApiResource(basePath, {
    fallback: RECORD_ERROR,
    initialData: null,
    onUnauthenticated,
  });
  const documents = usePaginatedList(basePath && `${basePath}/documents`, {
    fallback: DOCUMENTS_ERROR,
    initialFilters: { type: "" },
    onUnauthenticated,
  });

  if (patientId === null || recordResource.errorStatus === 404) {
    return <RecordState {...NOT_FOUND} />;
  }
  if (recordResource.errorStatus === 403) {
    return (
      <RecordState
        title="Acesso ao prontuário negado."
        message="O paciente não pertence a um grupo de atendimento ativo compartilhado."
      />
    );
  }
  if (recordResource.status === "error") {
    return <RecordState title="Prontuário indisponível." message={recordResource.error} />;
  }
  if (recordResource.status !== "ready") {
    return (
      <main className="doctor-main medical-center-state" role="status">
        <span className="medical-scan-line" aria-hidden="true" />
        <p>Montando prontuário autorizado…</p>
      </main>
    );
  }

  return (
    <main className="doctor-main">
      <MedicalRecord
        documents={documents}
        record={recordResource.data}
        onPatientUpdated={(updatedPatient) => recordResource.updateData((current) => ({
          ...current,
          patient: updatedPatient,
        }))}
        onUnauthenticated={onUnauthenticated}
      />
    </main>
  );
}

export default MedicalRecordView;

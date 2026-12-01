"use client";

import { useRef, useState } from "react";
import Download from "lucide-react/dist/esm/icons/download";
import FileText from "lucide-react/dist/esm/icons/file-text";
import Plus from "lucide-react/dist/esm/icons/plus";
import Trash2 from "lucide-react/dist/esm/icons/trash-2";

import {
  DOCUMENT_TYPES,
  DocumentUploadDialog,
} from "@/components/documents/document-upload-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PaginatedList } from "@/components/ui/paginated-list";
import { apiFetch, readApiError } from "@/lib/api";
import { OcrReviewPanel } from "@/components/documents/ocr-review-panel";


const TYPE_LABELS = Object.fromEntries(
  DOCUMENT_TYPES.map(({ value, label }) => [value, label]),
);
const STATUS_LABELS = {
  uploaded: "Enviado",
  processing: "Processando",
  needs_review: "Revisão necessária",
  confirmed: "Confirmado",
  failed: "Falha no processamento",
};

function formatDate(value) {
  if (!value) return "Data indisponível";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(
    new Date(value),
  );
}

function formatSize(value) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

const DOWNLOAD_ERROR = "Não foi possível baixar o documento.";
const DELETE_ERROR = "Não foi possível remover o documento.";
const OPEN_ERROR = "Não foi possível abrir o documento.";
const POPUP_BLOCKED = "Permita pop-ups para abrir o documento ou use Baixar.";
// Long enough for the browser viewer to load the blob; never persisted.
const OBJECT_URL_LIFETIME_MS = 60_000;

function doctorLabel(doctor) {
  return `${doctor.display_name} · CRM ${doctor.crm_number}/${doctor.crm_state}`;
}

// Copy for the removal confirmation. A patient removing a doctor's document
// must explicitly acknowledge who sent it before the action is enabled.
function removalCopy(documentItem, viewer) {
  const doctor = documentItem?.uploaded_by_doctor;
  if (viewer === "doctor") {
    return {
      title: "Remover documento",
      description: "O documento sairá do prontuário do paciente e deixará de ficar disponível para ele e para as equipes. Esta ação é registrada e não pode ser desfeita.",
      acknowledgement: "",
    };
  }
  if (doctor) {
    return {
      title: "Remover documento enviado por médico",
      description: `Este documento foi enviado por ${doctorLabel(doctor)}. Ao removê-lo, ele deixará de ficar disponível para você e para as equipes que acompanham seu prontuário. Esta ação é registrada e não pode ser desfeita.`,
      acknowledgement: `Entendo que este documento foi enviado por ${doctor.display_name}`,
    };
  }
  return {
    title: "Remover documento",
    description: "O documento deixará de ficar disponível imediatamente. Esta ação não pode ser desfeita.",
    acknowledgement: "",
  };
}

export function DigitalDocuments({
  basePath = "/me/documents",
  list,
  isAdult = false,
  onUnauthenticated = () => {},
  viewer = "patient",
  retryLabel = "Recarregar documentos",
  loadingText = "Carregando documentos…",
}) {
  const canUpload = viewer === "doctor" || isAdult;
  const canRemove = (documentItem) => (
    viewer === "doctor" ? Boolean(documentItem.can_remove) : isAdult
  );
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [operationError, setOperationError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const [openingId, setOpeningId] = useState(null);
  const [documentToDelete, setDocumentToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const triggerRef = useRef(null);

  function openDialog(event) {
    triggerRef.current = event.currentTarget;
    setIsDialogOpen(true);
  }

  async function downloadDocument(documentItem) {
    setOperationError("");
    setDownloadingId(documentItem.document_id);
    try {
      const response = await apiFetch(
        `${basePath}/${documentItem.document_id}/file`,
      );
      if (response.status === 401) {
        onUnauthenticated();
        return;
      }
      if (!response.ok) {
        setOperationError((await readApiError(response, DOWNLOAD_ERROR)).message);
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = documentItem.original_filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setOperationError(DOWNLOAD_ERROR);
    } finally {
      setDownloadingId(null);
    }
  }

  // Opens the tab inside the gesture so pop-up blockers allow it, then points
  // it at a temporary blob URL of the authorized file (spec 045).
  async function openDocument(documentItem) {
    setOperationError("");
    const tab = window.open("", "_blank");
    if (!tab) {
      setOperationError(POPUP_BLOCKED);
      return;
    }
    tab.opener = null;
    setOpeningId(documentItem.document_id);
    try {
      const response = await apiFetch(
        `${basePath}/${documentItem.document_id}/file`,
      );
      if (response.status === 401) {
        tab.close();
        onUnauthenticated();
        return;
      }
      if (!response.ok) {
        tab.close();
        setOperationError((await readApiError(response, OPEN_ERROR)).message);
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      tab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_LIFETIME_MS);
    } catch {
      tab.close();
      setOperationError(OPEN_ERROR);
    } finally {
      setOpeningId(null);
    }
  }

  async function deleteDocument() {
    if (!documentToDelete) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      const response = await apiFetch(
        `${basePath}/${documentToDelete.document_id}`,
        { method: "DELETE" },
      );
      if (response.status === 401) {
        onUnauthenticated();
        return;
      }
      if (!response.ok) {
        setDeleteError((await readApiError(response, DELETE_ERROR)).message);
        return;
      }
      list.resource.reload();
      setDocumentToDelete(null);
    } catch {
      setDeleteError(DELETE_ERROR);
    } finally {
      setIsDeleting(false);
    }
  }

  async function startOcr(documentItem) {
    setOperationError("");
    try {
      const response = await apiFetch(
        `${basePath}/${documentItem.document_id}/extraction`,
        { method: "POST" },
      );
      if (response.status === 401) {
        onUnauthenticated();
        return;
      }
      if (!response.ok) {
        setOperationError((await readApiError(response, "Não foi possível iniciar a leitura do documento.")).message);
        return;
      }
      list.resource.reload();
    } catch {
      setOperationError("Não foi possível iniciar a leitura do documento.");
    }
  }

  return (
    <section className="clinical-section document-section" aria-labelledby="documents-title">
      <header>
        <div>
          <p className="eyebrow">Arquivo clínico</p>
          <h2 id="documents-title">Documentos digitais</h2>
        </div>
        {canUpload ? (
          <button className="compact-action" type="button" onClick={openDialog}>
            <Plus aria-hidden="true" size={16} />
            Adicionar documento
          </button>
        ) : null}
      </header>

      <PaginatedList
        list={list}
        searchLabel="Buscar documentos"
        filters={[{
          id: `${viewer}-document-type-filter`,
          label: "Tipo",
          value: list.filters.type,
          onChange: (value) => list.setFilter("type", value),
          options: DOCUMENT_TYPES,
        }]}
        itemLabel="documentos"
        loadingText={loadingText}
        emptyText="Nenhum documento disponível."
        retryLabel={retryLabel}
        renderEmpty={() => (
          <div className="document-empty">
            <FileText aria-hidden="true" size={22} />
            <div>
              <strong>Nenhum documento disponível.</strong>
              <p>{canUpload ? "Envie um arquivo ou digitalize sua primeira página." : "Os documentos aparecerão aqui."}</p>
            </div>
          </div>
        )}
        renderItems={(items) => (
          <ul className="document-list">
            {items.map((documentItem) => (
              <li key={documentItem.document_id}>
                <div className="document-icon"><FileText aria-hidden="true" size={20} /></div>
                <button
                  className="document-copy document-open"
                  type="button"
                  aria-label={`Abrir ${documentItem.title}`}
                  disabled={openingId === documentItem.document_id}
                  onClick={() => openDocument(documentItem)}
                >
                  <strong>{documentItem.title}</strong>
                  <span>{TYPE_LABELS[documentItem.type] || "Documento"} · {formatSize(documentItem.size_bytes)}</span>
                  <small>{documentItem.original_filename} · {formatDate(documentItem.created_at)}</small>
                  {documentItem.uploaded_by_doctor ? (
                    <small className="document-uploader">
                      Enviado por {doctorLabel(documentItem.uploaded_by_doctor)}
                    </small>
                  ) : null}
                </button>
                <span className="document-status">{STATUS_LABELS[documentItem.status] || documentItem.status}</span>
                {isAdult && documentItem.type === "exam" && documentItem.status === "uploaded" ? (
                  <button
                    className="ocr-review-trigger"
                    type="button"
                    aria-label={`Extrair resultados de ${documentItem.title}`}
                    onClick={() => startOcr(documentItem)}
                  >
                    Extrair resultados
                  </button>
                ) : null}
                {isAdult && documentItem.type === "exam" && documentItem.status === "needs_review" ? (
                  <OcrReviewPanel
                    documentItem={documentItem}
                    onUnauthenticated={onUnauthenticated}
                    onComplete={() => list.resource.reload()}
                  />
                ) : null}
                <div className="document-actions">
                  <button
                    type="button"
                    aria-label={`Baixar ${documentItem.title}`}
                    disabled={downloadingId === documentItem.document_id}
                    onClick={() => downloadDocument(documentItem)}
                  >
                    <Download aria-hidden="true" size={17} />
                  </button>
                  {canRemove(documentItem) ? (
                    <button
                      type="button"
                      aria-label={`Remover ${documentItem.title}`}
                      onClick={() => setDocumentToDelete(documentItem)}
                    >
                      <Trash2 aria-hidden="true" size={17} />
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      />

      {openingId ? (
        <p className="document-opening" role="status">Abrindo documento…</p>
      ) : null}

      {operationError ? (
        <p className="form-error document-operation-error" role="alert">
          {operationError}
        </p>
      ) : null}

      <DocumentUploadDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onUploaded={() => list.resource.reload()}
        onUnauthenticated={onUnauthenticated}
        returnFocusRef={triggerRef}
        uploadPath={basePath}
      />

      <ConfirmDialog
        isOpen={Boolean(documentToDelete)}
        onOpenChange={(open) => {
          if (!open) setDocumentToDelete(null);
        }}
        kicker="Arquivo clínico"
        {...removalCopy(documentToDelete, viewer)}
        confirmLabel="Remover documento"
        error={deleteError}
        isSaving={isDeleting}
        onConfirm={deleteDocument}
      />
    </section>
  );
}

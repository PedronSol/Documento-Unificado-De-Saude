"use client";

import { useRef, useState } from "react";
import Check from "lucide-react/dist/esm/icons/check";
import Pencil from "lucide-react/dist/esm/icons/pencil";
import Plus from "lucide-react/dist/esm/icons/plus";
import Trash2 from "lucide-react/dist/esm/icons/trash-2";
import Clock3 from "lucide-react/dist/esm/icons/clock-3";
import CircleAlert from "lucide-react/dist/esm/icons/circle-alert";

import { PaginatedList } from "@/components/ui/paginated-list";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EMPTY_VACCINE_FORM, VaccineDialog } from "@/components/vaccines/vaccine-dialog";
import { VaccineRemoveDialog } from "@/components/vaccines/vaccine-remove-dialog";
import { usePaginatedList } from "@/hooks/use-paginated-list";
import { apiFetch, readApiError } from "@/lib/api";


const STATUS_LABEL = {
  applied: "Aplicada",
  pending: "Pendente",
  overdue: "Atrasada",
};

const STATUS_FILTER_OPTIONS = Object.entries(STATUS_LABEL).map(([value, label]) => ({
  value,
  label,
}));
const SAVE_VACCINE_ERROR = "Não foi possível salvar a vacina.";
const DELETE_VACCINE_ERROR = "Não foi possível remover a vacina.";


export function VaccinationHistory({ isAdult, onUnauthenticated }) {
  const list = usePaginatedList("/me/vaccines", {
    fallback: "Não foi possível carregar suas vacinas.",
    initialFilters: { status: "" },
    onUnauthenticated,
  });
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_VACCINE_FORM);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [vaccineToDelete, setVaccineToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const dialogTriggerRef = useRef(null);
  const deleteTriggerRef = useRef(null);

  function openNewVaccine(event) {
    dialogTriggerRef.current = event.currentTarget;
    setEditingId(null);
    setForm(EMPTY_VACCINE_FORM);
    setActionError("");
    setIsModalOpen(true);
  }

  function openEditVaccine(vaccine, trigger) {
    dialogTriggerRef.current = trigger;
    setEditingId(vaccine.vaccine_id);
    setForm({
      name: vaccine.name,
      dose: vaccine.dose,
      administered_on: vaccine.administered_on || "",
      status: vaccine.status,
    });
    setActionError("");
    setIsModalOpen(true);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function saveVaccine(event) {
    event.preventDefault();
    setIsSaving(true);
    setActionError("");
    const path = editingId
      ? `/me/vaccines/${editingId}`
      : "/me/vaccines";

    try {
      const response = await apiFetch(path, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          administered_on: form.administered_on || null,
        }),
      });
      if (response.status === 401) {
        onUnauthenticated();
        return;
      }
      if (!response.ok) {
        setActionError((await readApiError(response, SAVE_VACCINE_ERROR)).message);
        return;
      }

      list.resource.reload();
      setIsModalOpen(false);
    } catch {
      setActionError(SAVE_VACCINE_ERROR);
    } finally {
      setIsSaving(false);
    }
  }

  function openDeleteVaccine(vaccine, trigger) {
    deleteTriggerRef.current = trigger;
    setVaccineToDelete(vaccine);
    setDeleteError("");
  }

  async function deleteVaccine() {
    if (!vaccineToDelete) {
      return;
    }

    setIsDeleting(true);
    setDeleteError("");
    try {
      const response = await apiFetch(
        `/me/vaccines/${vaccineToDelete.vaccine_id}`,
        { method: "DELETE" },
      );
      if (response.status === 401) {
        onUnauthenticated();
        return;
      }
      if (!response.ok) {
        setDeleteError((await readApiError(response, DELETE_VACCINE_ERROR)).message);
        return;
      }
      list.resource.reload();
      setVaccineToDelete(null);
    } catch {
      setDeleteError(DELETE_VACCINE_ERROR);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
    <section className="clinical-section" aria-labelledby="vaccines-title">
      <header>
        <div>
          <p className="eyebrow">Linha do tempo clínica</p>
          <h2 id="vaccines-title">Histórico de Vacinação</h2>
        </div>
        {isAdult ? (
          <Button
            className="compact-action"
            variant="outline"
            type="button"
            onClick={openNewVaccine}
          >
            <Plus aria-hidden="true" size={16} />
            Adicionar vacina
          </Button>
        ) : null}
      </header>

      {actionError ? (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      ) : null}

      <PaginatedList
        list={list}
        searchLabel="Buscar vacinas"
        filters={[{
          id: "vaccine-status-filter",
          label: "Status",
          value: list.filters.status,
          onChange: (value) => list.setFilter("status", value),
          options: STATUS_FILTER_OPTIONS,
        }]}
        itemLabel="vacinas"
        loadingText="Carregando vacinas…"
        emptyText="Nenhuma vacina registrada."
        retryLabel="Recarregar vacinas"
        renderItems={(items) => (
          <div className="vaccine-grid">
            {items.map((vaccine) => (
              <Card className="vaccine-entry" key={vaccine.vaccine_id}>
                <Badge className="vaccine-status" data-status={vaccine.status}>
                  {vaccine.status === "applied" ? <Check aria-hidden="true" size={14} />
                    : vaccine.status === "pending" ? <Clock3 aria-hidden="true" size={14} />
                      : <CircleAlert aria-hidden="true" size={14} />}
                  {STATUS_LABEL[vaccine.status]}
                </Badge>
                <h3>{vaccine.name}</h3>
                <p>{vaccine.dose}</p>
                <small>
                  {vaccine.administered_on
                    ? `Aplicada em ${vaccine.administered_on}`
                    : "Sem data de aplicação"}
                </small>
                {isAdult ? (
                  <div className="vaccine-actions">
                    <Button variant="ghost" size="icon"
                      type="button"
                      onClick={(event) =>
                        openEditVaccine(vaccine, event.currentTarget)
                      }
                      aria-label={`Editar ${vaccine.name}`}
                    >
                      <Pencil aria-hidden="true" size={15} />
                    </Button>
                    <Button variant="ghost" size="icon"
                      type="button"
                      onClick={(event) =>
                        openDeleteVaccine(vaccine, event.currentTarget)
                      }
                      aria-label={`Excluir ${vaccine.name}`}
                    >
                      <Trash2 aria-hidden="true" size={15} />
                    </Button>
                  </div>
                ) : null}
              </Card>
            ))}
          </div>
        )}
      />
    </section>

      <VaccineDialog
        actionError={actionError}
        editingId={editingId}
        form={form}
        isOpen={isModalOpen}
        isSaving={isSaving}
        onFieldChange={updateField}
        onOpenChange={setIsModalOpen}
        onSubmit={saveVaccine}
        returnFocusRef={dialogTriggerRef}
      />
      <VaccineRemoveDialog
        error={deleteError}
        isOpen={vaccineToDelete !== null}
        isRemoving={isDeleting}
        onConfirm={deleteVaccine}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setVaccineToDelete(null);
          }
        }}
        returnFocusRef={deleteTriggerRef}
        vaccine={vaccineToDelete}
      />
    </>
  );
}

export default VaccinationHistory;

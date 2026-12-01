"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { PaginatedList } from "@/components/ui/paginated-list";
import { usePaginatedList } from "@/hooks/use-paginated-list";
import { apiFetch, readApiError } from "@/lib/api";


const FIELDS = [
  ["chief_complaint", "Motivo ou queixa"],
  ["assessment", "Avaliação"],
  ["conduct", "Conduta"],
  ["follow_up_plan", "Plano de acompanhamento"],
];
const EMPTY = { occurred_at: "", chief_complaint: "", assessment: "", conduct: "", follow_up_plan: "" };


export function ConsultationHistory({ patientId, onUnauthenticated }) {
  const path = `/medical/patients/${patientId}/consultations`;
  const list = usePaginatedList(path, {
    fallback: "Não foi possível carregar as consultas.",
    onUnauthenticated,
  });
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const response = await apiFetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          occurred_at: new Date(form.occurred_at).toISOString(),
        }),
      });
      if (response.status === 401) {
        onUnauthenticated();
        return;
      }
      if (!response.ok) {
        setError((await readApiError(response, "Não foi possível registrar a consulta.")).message);
        return;
      }
      setForm(EMPTY);
      setFeedback("Consulta registrada com sucesso.");
      list.resource.reload();
    } catch {
      setError("Não foi possível registrar a consulta.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="medical-consultation-section" aria-labelledby="consultations-title">
      <header>
        <div>
          <p className="eyebrow">Histórico de atendimento</p>
          <h2 id="consultations-title">Consultas</h2>
        </div>
      </header>
      <form className="medical-consultation-form" onSubmit={save}>
        <h3>Registrar consulta</h3>
        <p>Preencha os dados do atendimento deste paciente.</p>
        <label htmlFor="consultation-time">Data e hora</label>
        <input id="consultation-time" type="datetime-local" required value={form.occurred_at}
          onChange={(event) => setForm((current) => ({ ...current, occurred_at: event.target.value }))} />
        {FIELDS.map(([name, label]) => (
          <div className="medical-consultation-field" key={name}>
            <label htmlFor={`consultation-${name}`}>{label}</label>
            <textarea id={`consultation-${name}`} required maxLength={4000} rows={3}
              value={form[name]}
              onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))} />
          </div>
        ))}
        {error ? <p role="alert" className="form-error">{error}</p> : null}
        {feedback ? <p role="status">{feedback}</p> : null}
        <Button type="submit" disabled={saving}>
          {saving ? "Registrando…" : "Registrar consulta"}
        </Button>
      </form>
      <div className="medical-consultation-history-scroll" role="region" aria-label="Histórico de consultas" tabIndex={0}>
        <PaginatedList
          list={list}
          searchLabel="Buscar consultas"
          itemLabel="consultas"
          loadingText="Carregando consultas…"
          emptyText="Nenhuma consulta registrada."
          retryLabel="Recarregar consultas"
          renderItems={(items) => (
            <div className="medical-consultation-list">
              {items.map((item) => (
                <article key={item.consultation_id}>
                  <h3>{item.chief_complaint}</h3>
                  <p><time dateTime={item.occurred_at}>
                    {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(item.occurred_at))}
                  </time> · {item.doctor_name}</p>
                  <dl>
                    <div><dt>Avaliação</dt><dd>{item.assessment}</dd></div>
                    <div><dt>Conduta</dt><dd>{item.conduct}</dd></div>
                    <div><dt>Plano de acompanhamento</dt><dd>{item.follow_up_plan}</dd></div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        />
      </div>
    </section>
  );
}

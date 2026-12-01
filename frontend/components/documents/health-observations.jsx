"use client";

import { useApiResource } from "@/hooks/use-api-resource";


const LOAD_ERROR = "Não foi possível carregar os resultados confirmados.";

function formatCollectionDate(value) {
  if (!value) return "Data de coleta não informada";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${value}T00:00:00Z`),
  );
}

export function HealthObservations({ onUnauthenticated }) {
  const resource = useApiResource("/me/observations", {
    fallback: LOAD_ERROR,
    initialData: { items: [] },
    onUnauthenticated,
  });
  const items = resource.data?.items || [];

  return (
    <section className="clinical-section health-observations-section" aria-labelledby="observations-title">
      <header>
        <div>
          <p className="eyebrow">Histórico clínico</p>
          <h2 id="observations-title">Resultados de exames</h2>
        </div>
      </header>
      {resource.status === "loading" ? <p role="status">Carregando resultados confirmados…</p> : null}
      {resource.status === "error" ? (
        <div className="empty-state" role="alert">
          <p>{resource.error || LOAD_ERROR}</p>
          <button className="compact-action" type="button" onClick={resource.reload}>Recarregar resultados</button>
        </div>
      ) : null}
      {resource.status === "ready" && items.length === 0 ? (
        <p className="health-observations-empty">Nenhum resultado de exame confirmado.</p>
      ) : null}
      {items.length ? (
        <ul className="health-observations-list">
          {items.map((item) => (
            <li key={item.observation_id}>
              <div>
                <h3>{item.analyte}</h3>
                <p className="health-observation-value">{item.value} {item.unit}</p>
                <p>{formatCollectionDate(item.collected_on)}</p>
                {item.reference_range ? <p>Referência informada: {item.reference_range}</p> : null}
                <p className="health-observation-source">
                  {item.source_status === "removed"
                    ? "Documento de origem removido"
                    : "Confirmado a partir do documento enviado"}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

"use client";

import { useState } from "react";

import { apiFetch, readApiError } from "@/lib/api";

const LOAD_ERROR = "Não foi possível carregar os resultados extraídos.";
const SAVE_ERROR = "Não foi possível salvar a revisão.";
const CONFIRM_ERROR = "Não foi possível confirmar os resultados.";

export function OcrReviewPanel({ documentItem, onUnauthenticated, onComplete }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState([]);

  async function openReview() {
    setIsOpen(true);
    setIsLoading(true);
    setError("");
    try {
      const response = await apiFetch(`/me/documents/${documentItem.document_id}/extraction`);
      if (response.status === 401) {
        onUnauthenticated();
        return;
      }
      if (!response.ok) {
        setError((await readApiError(response, LOAD_ERROR)).message);
        return;
      }
      const body = await response.json();
      setResults(body.results || []);
    } catch {
      setError(LOAD_ERROR);
    } finally {
      setIsLoading(false);
    }
  }

  function updateResult(fieldId, updates) {
    setResults((current) => current.map((result) => (
      result.field_id === fieldId ? { ...result, ...updates } : result
    )));
  }

  async function confirmResults() {
    setIsSaving(true);
    setError("");
    try {
      const correctionResponse = await apiFetch(
        `/me/documents/${documentItem.document_id}/extraction`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            results: results.map(({ field_id, analyte, value, unit, collected_on, reference_range, reviewed }) => ({
              field_id, analyte, value, unit, collected_on, reference_range, reviewed,
            })),
          }),
        },
      );
      if (correctionResponse.status === 401) {
        onUnauthenticated();
        return;
      }
      if (!correctionResponse.ok) {
        setError((await readApiError(correctionResponse, SAVE_ERROR)).message);
        return;
      }
      const response = await apiFetch(`/me/documents/${documentItem.document_id}/confirm`, { method: "POST" });
      if (response.status === 401) {
        onUnauthenticated();
        return;
      }
      if (!response.ok) {
        setError((await readApiError(response, CONFIRM_ERROR)).message);
        return;
      }
      setIsOpen(false);
      onComplete();
    } catch {
      setError(CONFIRM_ERROR);
    } finally {
      setIsSaving(false);
    }
  }

  const canConfirm = results.every((result) => result.confidence >= 0.90 || result.reviewed);

  return (
    <div className="ocr-review">
      {!isOpen ? (
        <button
          className="ocr-review-trigger"
          type="button"
          onClick={openReview}
          aria-label={`Revisar resultados de ${documentItem.title}`}
        >
          Revisar resultados
        </button>
      ) : (
        <div className="ocr-review-panel" aria-label={`Revisão de ${documentItem.title}`}>
          <h3>Resultados sugeridos pelo OCR</h3>
          <p>Confira cada valor no documento original. A confiança do OCR não indica validade clínica.</p>
          {isLoading ? <p role="status">Carregando resultados…</p> : null}
          {!isLoading && results.length === 0 ? <p>Nenhum resultado quantitativo foi reconhecido. Confira o documento original.</p> : null}
          {results.map((result) => (
            <fieldset className="ocr-result" key={result.field_id}>
              <legend>{result.analyte}</legend>
              <div className="ocr-result-fields">
                <label>
                  Valor
                  <input
                    aria-label={`Valor de ${result.analyte}`}
                    inputMode="decimal"
                    value={result.value}
                    onChange={(event) => updateResult(result.field_id, { value: event.target.value })}
                  />
                </label>
                <label>
                  Unidade
                  <input
                    aria-label={`Unidade de ${result.analyte}`}
                    value={result.unit}
                    onChange={(event) => updateResult(result.field_id, { unit: event.target.value })}
                  />
                </label>
              </div>
              {result.reference_range ? <p>Referência informada no documento: {result.reference_range}</p> : null}
              <p>{Math.round(result.confidence * 100)}% de confiança do OCR</p>
              {result.confidence < 0.90 ? (
                <label className="ocr-review-check">
                  <input
                    type="checkbox"
                    checked={Boolean(result.reviewed)}
                    onChange={(event) => updateResult(result.field_id, { reviewed: event.target.checked })}
                  />
                  Revisei {result.analyte} no documento original
                </label>
              ) : null}
            </fieldset>
          ))}
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <div className="ocr-review-actions">
            <button type="button" onClick={() => setIsOpen(false)} disabled={isSaving}>Fechar revisão</button>
            <button type="button" onClick={confirmResults} disabled={isLoading || isSaving || !canConfirm}>
              {isSaving ? "Confirmando…" : "Confirmar resultados"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DigitalDocuments } from "@/components/documents/digital-documents";
import { apiFetch } from "@/lib/api";
import { staticList } from "./utils/paged-api";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal()),
  apiFetch: vi.fn(),
}));

const exam = {
  document_id: 41,
  title: "Exame de sangue",
  type: "exam",
  original_filename: "exame.pdf",
  media_type: "application/pdf",
  size_bytes: 1024,
  status: "needs_review",
  created_at: "2026-11-30T12:00:00Z",
  uploaded_by_doctor: null,
};

function response(body, status = 200) {
  return { ok: status < 300, status, json: async () => body };
}

describe("revisão de OCR", () => {
  beforeEach(() => apiFetch.mockReset());

  it("carrega extração, exige revisão de baixa confiança e só confirma após revisar", async () => {
    apiFetch.mockResolvedValueOnce(response({
      document_id: 41,
      status: "needs_review",
      results: [{
        field_id: "f1", analyte: "Glicemia", value: "98", unit: "mg/dL",
        collected_on: null, reference_range: "70-99", confidence: 0.72,
        reviewed: false, original_value: "98",
      }],
    }));
    render(<DigitalDocuments list={staticList([exam])} isAdult />);

    fireEvent.click(screen.getByRole("button", { name: "Revisar resultados de Exame de sangue" }));
    expect(await screen.findByText("Glicemia")).toBeInTheDocument();
    expect(screen.getByText(/72% de confiança/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar resultados" })).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("button", { name: "Confirmar resultados" })).toBeEnabled();
  });

  it("enfileira OCR sem esperar a extração na requisição", async () => {
    const uploaded = { ...exam, status: "uploaded" };
    apiFetch.mockResolvedValueOnce(response({ document_id: 41, status: "processing" }, 202));
    const reload = vi.fn();
    render(<DigitalDocuments list={staticList([uploaded], { reload })} isAdult />);

    fireEvent.click(screen.getByRole("button", { name: "Extrair resultados de Exame de sangue" }));
    await waitFor(() => expect(apiFetch).toHaveBeenCalledWith(
      "/me/documents/41/extraction", { method: "POST" },
    ));
    expect(reload).toHaveBeenCalled();
  });
});

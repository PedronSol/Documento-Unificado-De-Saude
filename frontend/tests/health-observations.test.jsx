import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HealthObservations } from "@/components/documents/health-observations";

vi.mock("@/hooks/use-api-resource", () => ({
  useApiResource: () => ({
    data: { items: [{
      observation_id: 1,
      analyte: "Glicemia",
      value: "98.5",
      unit: "mg/dL",
      collected_on: "2026-11-30",
      reference_range: "70-99 mg/dL",
      source_status: "removed",
    }] },
    status: "ready",
    reload: vi.fn(),
  }),
}));

describe("resultados de exames confirmados", () => {
  it("mostra valor, unidade e fonte removida sem interpretar resultado", () => {
    render(<HealthObservations onUnauthenticated={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Resultados de exames" })).toBeInTheDocument();
    expect(screen.getByText("Glicemia")).toBeInTheDocument();
    expect(screen.getByText("98.5 mg/dL")).toBeInTheDocument();
    expect(screen.getByText("Documento de origem removido")).toBeInTheDocument();
    expect(screen.queryByText(/normal|alterado|alto|baixo/i)).not.toBeInTheDocument();
  });
});

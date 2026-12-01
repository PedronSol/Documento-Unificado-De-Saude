import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import LandingPage from "@/app/page";
import LoginPage from "@/app/login/page";

describe("public landing page", () => {
  it("presents product information and internal account destinations", () => {
    const { container } = render(<LandingPage />);

    expect(screen.getByRole("heading", { name: /sua saúde completa/i })).toBeInTheDocument();
    expect(screen.getByText(/a plataforma inteligente onde você faz upload/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /paciente, deixe a papelada/i })).toBeInTheDocument();
    expect(container.querySelector(".hero-card")).toBeInTheDocument();
    expect(container.querySelectorAll(".app-screenshot-real")).toHaveLength(3);
    expect(container.querySelector(".phone-mockup-benefits img")).toHaveAttribute("src", "/landing/assets/dus-documents.png");
    expect(screen.getAllByRole("link", { name: /criar meu dus/i }).every((link) => link.getAttribute("href") === "/register")).toBe(true);
    const headerLogin = screen.getByRole("link", { name: "Entrar" });
    const headerCreate = container.querySelector(".header-cta-link");
    expect(headerLogin).toHaveAttribute("href", "/login");
    expect(headerLogin.compareDocumentPosition(headerCreate) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("link", { name: "Já tenho conta" })).toHaveAttribute("href", "/login");
  });

  it("exposes the mobile menu control and navigation targets", () => {
    const { container } = render(<LandingPage />);
    const toggle = screen.getByRole("button", { name: /abrir menu/i });
    const mobileNavigation = container.querySelector("#mobileNav");

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "mobileNav");
    expect(mobileNavigation.querySelector('a[href="#recursos"]')).toBeInTheDocument();
  });

  it("keeps the existing login form at /login", () => {
    render(<LoginPage />);
    expect(screen.getByRole("heading", { name: "Entre na sua conta" })).toBeInTheDocument();
  });
});

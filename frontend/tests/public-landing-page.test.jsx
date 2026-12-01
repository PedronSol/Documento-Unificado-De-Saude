import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import LandingPage from "@/app/page";
import LoginPage from "@/app/login/page";

describe("public landing page", () => {
  it("presents product information and internal account destinations", () => {
    render(<LandingPage />);

    expect(screen.getByRole("heading", { name: /sua saúde completa/i })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /criar meu dus/i })[0]).toHaveAttribute("href", "/register");
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/login");
  });

  it("opens and closes the mobile navigation accessibly", () => {
    render(<LandingPage />);
    const toggle = screen.getByRole("button", { name: /abrir menu/i });

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const mobileNavigation = screen.getByRole("navigation", { name: /menu móvel/i });
    fireEvent.click(mobileNavigation.querySelector('a[href="#recursos"]'));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps the existing login form at /login", () => {
    render(<LoginPage />);
    expect(screen.getByRole("heading", { name: "Entre na sua conta" })).toBeInTheDocument();
  });
});

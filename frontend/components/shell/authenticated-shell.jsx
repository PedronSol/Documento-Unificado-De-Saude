"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import RefreshCw from "lucide-react/dist/esm/icons/refresh-cw";

import { AccountMenu } from "@/components/shell/account-menu";
import { ContextSwitcher } from "@/components/shell/context-switcher";
import { ClinicalDrawerContext } from "@/components/ui/clinical-drawer-context";
import { apiFetch } from "@/lib/api";
import { contextKeyForPath, listContexts } from "@/lib/areas";
import { useSessionStore } from "@/stores/session-store";


function redirectToLogin() {
  window.location.replace("/");
}


function ShellState({ status, error, onRetry }) {
  if (status === "error") {
    return (
      <main className="home-state">
        <p role="alert">{error}</p>
        <button type="button" onClick={onRetry}>
          <RefreshCw aria-hidden="true" size={16} />
          Tentar novamente
        </button>
      </main>
    );
  }
  return (
    <main className="home-state" role="status">
      <span className="document-pulse" aria-hidden="true" />
      <p>Validando sua identidade…</p>
    </main>
  );
}


export function AuthenticatedShell({ children, onUnauthenticated = redirectToLogin }) {
  const pathname = usePathname();
  const status = useSessionStore((state) => state.status);
  const identity = useSessionStore((state) => state.identity);
  const error = useSessionStore((state) => state.error);
  const loadIdentity = useSessionStore((state) => state.loadIdentity);
  const expireSession = useSessionStore((state) => state.expireSession);
  const setActingPatient = useSessionStore((state) => state.setActingPatient);
  const [drawerOpener, setDrawerOpener] = useState(null);

  const registerClinicalDrawer = useCallback((opener) => {
    setDrawerOpener(() => opener);
    return () => setDrawerOpener((current) => current === opener ? null : current);
  }, []);

  useEffect(() => {
    loadIdentity();
  }, [loadIdentity]);

  useEffect(() => {
    if (status === "unauthenticated") {
      onUnauthenticated();
    }
  }, [status, onUnauthenticated]);

  if (status !== "ready") {
    return <ShellState status={status} error={error} onRetry={loadIdentity} />;
  }

  const contexts = listContexts(identity, pathname);
  const activeKey = contextKeyForPath(pathname);
  const activeLabel = contexts.find(({ key }) => key === activeKey)?.label;
  const ownPatientContext = activeKey === "patient" && identity.patient_profile;
  const avatarName = ownPatientContext
    ? identity.patient_profile.preferred_name
    : identity.user.display_name;

  async function logout() {
    setActingPatient(null);
    try {
      await apiFetch("/logout", { method: "POST" });
    } finally {
      expireSession();
    }
  }

  return (
    <ClinicalDrawerContext.Provider value={registerClinicalDrawer}>
    <div
      className={contexts.length > 1
        ? "authenticated-shell has-context-dock"
        : "authenticated-shell"}
    >
      <header className="identity-bar">
        <div className={drawerOpener ? "identity-brand has-clinical-drawer" : "identity-brand"}>
          {drawerOpener ? (
            <button
              className="identity-brand-drawer-trigger"
              type="button"
              aria-label="Abrir menu de seções pelo DUS"
              onClick={(event) => drawerOpener(event.currentTarget)}
            >
              <span aria-hidden="true">D</span>
            </button>
          ) : null}
          <a href="/home" className="identity-brand-home" aria-label="Documento Unificado de Saúde">
            <span aria-hidden="true">D</span>
            <strong>DUS</strong>
          </a>
        </div>

        {contexts.length === 1 ? (
          <p className="single-context">{contexts[0].label}</p>
        ) : null}

        <div className="identity-actions">
          <div className="identity-account">
            <AccountMenu
              name={identity.user.display_name}
              avatarName={avatarName}
              email={identity.user.email}
              src={ownPatientContext ? identity.patient_profile.avatar_url : null}
              onLogout={() => void logout()}
            />
            <div className="identity-account-copy">
              <span>{avatarName}</span>
              <small>{activeLabel || "Identidade autenticada"}</small>
            </div>
          </div>
        </div>
      </header>

      {contexts.length > 1 ? (
        <ContextSwitcher contexts={contexts} activeKey={activeKey} />
      ) : null}

      {children}
    </div>
    </ClinicalDrawerContext.Provider>
  );
}

export default AuthenticatedShell;

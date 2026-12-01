"use client";

import Link from "next/link";
import { useState } from "react";

const sections = [["Início", "inicio"], ["Recursos", "recursos"], ["Como funciona", "como-funciona"]];
const features = [
  ["↑", "Documentos e exames", "Envie laudos em PDF, fotos de receitas, exames de sangue e relatórios médicos em poucos toques."],
  ["▦", "Compartilhamento em consulta", "Crie um acesso temporário por QR Code para compartilhar seu resumo com o profissional de saúde."],
  ["⌁", "Resumo e marcadores de saúde", "Tipo sanguíneo, alergias e condições crônicas organizados para você consultar quando precisar."],
  ["＋", "Histórico de vacinação", "Mantenha doses aplicadas e comprovantes de imunização centralizados."],
];
const steps = [
  ["Perfil", "1. Cadastre seu perfil", "Informe seus dados básicos e tenha sua identidade de saúde pronta."],
  ["Documentos", "2. Organize seus documentos", "Adicione laudos, comprovantes de vacinas e exames ao seu espaço."],
  ["Resumo", "3. Compartilhe em uma consulta", "Gere um link temporário ou QR Code para compartilhar seu resumo."],
];

function PreviewIllustration({ compact = false, label = "DUS" }) {
  return (
    <div className={`landing-preview${compact ? " landing-preview-compact" : ""}`} aria-hidden="true">
      <div className="landing-preview-top"><span className="landing-preview-mark">✚</span><span>{label}</span><span className="landing-preview-dot" /></div>
      <div className="landing-preview-heading" />
      <div className="landing-preview-row"><span className="landing-preview-icon" /><span><i /><i /></span></div>
      <div className="landing-preview-row"><span className="landing-preview-icon" /><span><i /><i /></span></div>
      {!compact && <div className="landing-preview-row"><span className="landing-preview-icon" /><span><i /><i /></span></div>}
    </div>
  );
}

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="landing-page" id="inicio">
      <header className="landing-header">
        <div className="landing-header-inner">
          <a className="landing-brand" href="#inicio" aria-label="DUS — início" onClick={closeMenu}>
            <span className="landing-brand-mark" aria-hidden="true">✚</span>
            <span><strong>DUS</strong><small>Documento Unificado de Saúde</small></span>
          </a>
          <nav className="landing-desktop-nav" aria-label="Navegação principal">
            {sections.map(([label, id]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </nav>
          <div className="landing-header-actions">
            <Link className="landing-login-link" href="/login">Entrar</Link>
            <Link className="landing-button landing-button-small" href="/register">Criar meu DUS</Link>
          </div>
          <button className="landing-menu-toggle" type="button" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={menuOpen} aria-controls="landing-mobile-nav" onClick={() => setMenuOpen((open) => !open)}>
            <span aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
          </button>
        </div>
        <nav id="landing-mobile-nav" className="landing-mobile-nav" aria-label="Menu móvel" hidden={!menuOpen}>
          {sections.map(([label, id]) => <a key={id} href={`#${id}`} onClick={closeMenu}>{label}</a>)}
          <Link href="/login" onClick={closeMenu}>Entrar</Link>
          <Link className="landing-button" href="/register" onClick={closeMenu}>Criar meu DUS</Link>
        </nav>
      </header>

      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-inner">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">Prontuário pessoal unificado</p>
            <h1 id="landing-title">Sua saúde completa, sempre na palma da sua mão.</h1>
            <p className="landing-lead">Organize documentos de saúde, laudos e vacinas. Compartilhe seu resumo com profissionais de saúde em poucos passos.</p>
            <div className="landing-hero-actions">
              <Link className="landing-button" href="/register">Criar meu DUS agora</Link>
              <Link className="landing-secondary-link" href="/login">Já tenho uma conta</Link>
            </div>
            <ul className="landing-proof-list"><li>Documentos e exames organizados</li><li>Compartilhamento temporário por QR Code</li><li>Você escolhe quando compartilhar</li></ul>
          </div>
          <div className="landing-hero-image"><PreviewIllustration /></div>
        </div>
      </section>

      <section className="landing-benefits" id="recursos" aria-labelledby="landing-benefits-title">
        <div className="landing-section-inner">
          <div className="landing-section-heading"><p className="landing-eyebrow">Praticidade e autonomia</p><h2 id="landing-benefits-title">Sua informação de saúde, mais fácil de encontrar.</h2><p>Cuide do que importa enquanto o DUS ajuda a manter seu histórico organizado.</p></div>
          <div className="landing-feature-grid">{features.map(([icon, title, description]) => <article className="landing-feature-card" key={title}><span aria-hidden="true" className="landing-feature-icon">{icon}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
        </div>
      </section>

      <section className="landing-steps" id="como-funciona" aria-labelledby="landing-steps-title">
        <div className="landing-section-inner"><div className="landing-section-heading"><p className="landing-eyebrow">Comece no seu ritmo</p><h2 id="landing-steps-title">Seu histórico de saúde em três passos.</h2></div>
          <div className="landing-step-grid">{steps.map(([label, title, description]) => <article className="landing-step-card" key={title}><PreviewIllustration compact label={label} /><div><h3>{title}</h3><p>{description}</p></div></article>)}</div>
        </div>
      </section>

      <section className="landing-final-cta" aria-labelledby="landing-final-title"><div className="landing-final-cta-inner"><p className="landing-eyebrow">Documento Unificado de Saúde</p><h2 id="landing-final-title">Tenha seu histórico de saúde organizado em um só lugar.</h2><p>Crie sua conta de paciente e comece a reunir suas informações.</p><Link className="landing-button landing-button-light" href="/register">Criar minha conta</Link></div></section>
      <footer className="landing-footer"><a href="#inicio">DUS · Documento Unificado de Saúde</a><Link href="/login">Entrar na minha conta</Link></footer>
    </main>
  );
}

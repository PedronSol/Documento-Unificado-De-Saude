import { readFileSync } from "node:fs";
import { join } from "node:path";
import Script from "next/script";

const sourceHtml = readFileSync(join(process.cwd(), "components/landing/source.html"), "utf8");
const sourceBody = sourceHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? "";
const landingMarkup = sourceBody
  .replace(/<script\s+src=["']app\.js["']\s*>\s*<\/script>/i, "")
  .replaceAll("assets/", "/landing/assets/")
  .replaceAll("https://dus-frontend-production.up.railway.app/", "/register")
  .replaceAll(' target="_blank"', "")
  .replaceAll(' rel="noopener noreferrer"', "")
  .replace(
    "      <!-- Botão CTA Desktop -->",
    '      <div class="header-account-actions"><a href="/login" class="header-login-link">Entrar</a>\n\n      <!-- Botão CTA Desktop -->',
  )
  .replace(
    '      <!-- Botão Hambúrguer Mobile -->',
    '      </div>\n\n      <!-- Botão Hambúrguer Mobile -->',
  )
  .replace(
    '          <div class="hero-proof-list">',
    '          <a href="/login" class="hero-login-link">Já tenho conta</a>\n\n          <div class="hero-proof-list">',
  )
  .replace('id="mobileToggle" aria-label="Abrir Menu"', 'id="mobileToggle" aria-expanded="false" aria-controls="mobileNav" aria-label="Abrir Menu"')
  .replace('id="mobileNav"', 'id="mobileNav" role="navigation" aria-label="Navegação móvel"');

export default function LandingPage() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        rel="stylesheet"
      />
      <div className="dus-landing-root" dangerouslySetInnerHTML={{ __html: landingMarkup }} />
      <Script src="/landing/app.js" strategy="afterInteractive" />
    </>
  );
}

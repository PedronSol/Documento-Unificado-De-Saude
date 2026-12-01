# PLAN — Integração da landing page DUS

## Escopo

Manter a spec `docs/specs/047-public-landing-page.md` na worktree
`dus-landing-page` e integrar a landing original de forma visualmente fiel à
rota pública Next.js, preservando seus assets e interações.

## Etapas

1. **SPEC REVIEW — concluído (2026-12-01)** — spec aprovada pelo usuário.
2. **RED — concluído (2026-12-01)** — teste mínimo falhou ao resolver
   `@/app/login/page`, que ainda não existia; falha esperada registrada na spec.
3. **GREEN** — preservar `/login`; trazer HTML, CSS, JavaScript e assets
   originais à rota `/`; apontar CTAs para `/register`.
4. **REFACTOR** — isolar seletores CSS na landing, corrigir atributos acessíveis
   sem alterar a aparência e preservar movimento/stepper original.
5. **VERIFICAÇÃO** — comparar visual em 320 px e desktop amplo, validar menu,
   stepper, CTAs, regressão de login, build e `git diff --check`.
6. **DOCUMENTAÇÃO** — atualizar spec, roadmap e PR com a correção de fidelidade.

## Resultado da correção

- HTML e conteúdo da origem são integrados na rota `/` e o CSS é escopado em
  `.dus-landing-root` para preservar outras áreas do produto.
- Screenshots, copy, cores, tipografia, menu e stepper/carrossel correspondem à
  landing original. Os CTAs de cadastro apontam para `/register`.
- A rota de login segue em `/login`.
- “Entrar” aparece ao lado de “Criar meu DUS” na barra superior, e “Já tenho
  conta” logo abaixo do CTA principal da hero; ambos levam a `/login`.
- RED da correção visual: os novos testes falharam quando a copy original e o
  seletor `#mobileNav` não existiam na implementação redesenhada.
- RED/GREEN dos links de login: o teste unitário falhou primeiro pela ausência
  de “Entrar”; após a implementação, os testes da landing passaram (3/3).
- Verificação E2E dos links e responsividade passou em 320 px e 1366 px. Build
  e `git diff --check` passaram. Reexecução isolada dos dois testes que
  excederam timeout na suíte completa passou (21/21); a suíte integral reportou
  368/370 por timeouts nesses dois casos não relacionados à landing.
- Os E2E usaram o Google Chrome instalado no host, pois o instalador Playwright
  desta versão não suporta Ubuntu 26.04.
- Atualização do PR: commits da correção serão registrados após o push.

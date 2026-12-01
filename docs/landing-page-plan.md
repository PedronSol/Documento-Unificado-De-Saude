# PLAN — Integração da landing page DUS

## Escopo

Entregar a spec `docs/specs/047-public-landing-page.md` na worktree
`dus-landing-page`, convertendo a referência estática em uma rota Next.js pública.

## Etapas

1. **SPEC REVIEW — concluído (2026-12-01)** — spec aprovada pelo usuário.
2. **RED — concluído (2026-12-01)** — teste mínimo falhou ao resolver
   `@/app/login/page`, que ainda não existia; falha esperada registrada na spec.
3. **GREEN — concluído** — mover a página de login existente para `/login`; converter a
   referência em componentes React por feature; integrar a landing em `/`; copiar
   apenas assets usados para `frontend/public/`; apontar CTAs a rotas internas.
4. **REFACTOR — concluído** — substituir screenshots com dados de demonstração
   por ilustrações abstratas em CSS; alinhar classes e estilos
   aos tokens existentes, validar semântica, foco, movimento reduzido e layout.
5. **VERIFICAÇÃO — concluída** — 370 testes unitários, 11 E2E direcionados
   (login/PWA), 2 E2E da landing em 320 px e 1366 px, build e `git diff --check`.
   Playwright usou Google Chrome do host porque o instalador não suporta Ubuntu
   26.04.
6. **DOCUMENTAÇÃO — concluída** — roadmap e spec atualizados. Referência de
   entrega: mudanças locais não commitadas na worktree `dus-landing-page`.

## Decisões propostas para revisão

- Preservar o formulário em `/login` e usar `/` exclusivamente como landing.
- Destinar CTAs de acesso a `/login` e cadastro a `/register`.
- Recriar o comportamento do menu/carrossel em React acessível, sem manter
  `app.js` com manipulação direta do DOM.
- Adaptar o visual à fonte Instrument Sans, ao design system e aos tokens
  semânticos existentes, em vez de portar as variáveis isoladas da referência.
- Não adicionar analytics, dependências ou chamadas à API.

## Estado atual

- Spec: DONE.
- Implementação: concluída.
- RED/GREEN/REFACTOR: registrados na spec.
- Verificação: unitários, E2E e build aprovados.
- Commits: `1f9d027` (spec e plano), `821a447` (implementação e testes).
- PR: [#19 — feat(frontend): add public DUS landing page](https://github.com/PedronSol/Documento-Unificado-De-Saude/pull/19), aberto contra `develop`.

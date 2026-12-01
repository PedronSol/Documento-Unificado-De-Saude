# Landing page pública do DUS

## Status

DONE — aprovada em 2026-12-01; implementação em `codex/public-landing-page-dus`, [PR #19](https://github.com/PedronSol/Documento-Unificado-De-Saude/pull/19).

## Contexto e problema

A página `/` atualmente apresenta o formulário de login, enquanto uma landing page
pública mantida em `docs/reference/landing-page-dus/` descreve os recursos do
produto. Isso mistura aquisição e autenticação no mesmo ponto de entrada e a
página de referência aponta seus CTAs para a URL de produção separada.

## Objetivo

Integrar a landing page como entrada pública da aplicação Next.js, preservando o
acesso de login e cadastro e mantendo os limites de autenticação e privacidade.

## Regras

1. `/` apresenta uma landing page pública, renderizada pelo frontend Next.js,
   usando React e estilos da feature; não carrega HTML, CSS ou JavaScript por
   iframe ou inclusão imperativa.
2. Links de navegação por seção funcionam por âncoras e menu móvel acessível,
   incluindo estado expandido, fechamento após escolha e respeito a reduced
   motion.
3. Todo CTA de criação de conta aponta internamente para `/register`; a ação
   para quem já tem conta aponta para `/login`.
4. `/login` apresenta a experiência de login atualmente em `/`, sem alterar
   autenticação, sessão ou integração Google. Login, cadastro e sessão existentes
   permanecem operacionais.
5. Recursos visuais são locais e não exibem capturas de telas com identidades,
   documentos ou informações clínicas de exemplo; ilustrações abstratas feitas
   em CSS/HTML são preferidas quando evitam esse tipo de dado.
6. A composição segue `docs/design-system.md`, Instrument Sans e tokens
   `--ds-*`. A landing page é institucional clínica e não introduz tokens
   paralelos, fontes editoriais ou linguagem visual desconectada.
7. A interface é mobile-first e utilizável de 320 px até desktop, sem overflow
   horizontal; links e controles têm foco visível e alvo interativo de 44 px.
8. A landing não faz requisições à API, não lê sessão ou dados clínicos e não
   altera cache do service worker.
9. Metadata da rota pública descreve o produto sem afirmar garantias regulatórias
   ou de segurança que não estejam comprovadas.

## Cenários de aceitação (Given/When/Then)

- Given visitante anônimo, When abre `/`, Then vê conteúdo público da landing e
  nenhuma chamada clínica/autenticada é iniciada.
- Given visitante, When escolhe “Criar meu DUS” em qualquer seção, Then navega
  para `/register` na mesma aplicação.
- Given visitante com conta, When escolhe “Entrar”, Then navega para `/login` e
  encontra o formulário existente.
- Given viewport móvel de 320 px, When navega pelo menu e pelas seções, Then
  consegue abrir/fechar o menu por teclado e toque, alcançar o conteúdo e não há
  overflow horizontal.
- Given viewport desktop ampla, When abre `/`, Then conteúdo permanece legível,
  alinhado ao limite de conteúdo do design system e as ilustrações são exibidas.
- Given preferência por movimento reduzido, When navega por âncoras ou carrossel,
  Then não é forçado movimento suave/animação não essencial.

## Contratos

- Rotas: `/` landing pública, `/login` formulário de autenticação atual,
  `/register` cadastro existente.
- API: nenhum endpoint novo ou alterado.
- Assets: arquivos locais versionados em `frontend/public/`.
- Estado: nenhum estado clínico ou sessão consumido pela landing.

## Erros e limites

- Ilustrações são decorativas e não são necessárias para entender o conteúdo ou
  usar os CTAs.
- Links de cadastro e login permanecem destinos explícitos; não redirecionar
  silenciosamente baseado em estado de sessão na landing.

## Segurança e privacidade

- Não incluir dados pessoais ou clínicos em URL, analytics, logs ou conteúdo
  demonstrativo.
- Não ampliar cache do service worker além da página offline genérica.
- Links externos informativos, se houver, usam `rel="noopener noreferrer"`.

## Não objetivos

- Alterar autenticação, cadastro, API, autorização, sessão ou service worker.
- Refazer telas autenticadas ou introduzir dependências.
- Configurar campanha, SEO avançado, analytics, pixels ou captura de leads.
- Publicar ou implantar o site.

## Estratégia de testes

- Teste de página: conteúdo principal e destinos dos CTAs `/register` e `/login`.
- Teste de interação: menu móvel com `aria-expanded`, navegação e fechamento.
- Playwright em 320 px e viewport desktop ampla; verificar ausência de overflow,
  foco/teclado e carregamento de assets.
- Executar suíte frontend afetada e build.

## Evidência RED/GREEN/REFACTOR

- **RED (2026-12-01):** `npm test -- --run tests/public-landing-page.test.jsx`
  falhou ao resolver `@/app/login/page`, pois a rota ainda não existia. Essa foi
  a razão esperada antes da alteração de produção.
- **GREEN:** os 5 testes unitários direcionados passaram; a suíte completa
  passou com 370 testes. Playwright validou a landing em 320 px e 1366 px,
  incluindo overflow e menu por teclado; 9 regressões de login e 2 de PWA
  passaram. `npm run build` gerou `/` e `/login` com sucesso.
- O host anuncia Ubuntu 26.04, que não é suportado pelo instalador de browsers
  desta versão do Playwright. A regressão foi executada usando o Google Chrome
  instalado no host, pela opção `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

## Critérios de aceite

- Todos os cenários acima implementados e cobertos.
- `/` e `/login` funcionam em sessão anônima, e login existente não muda.
- Visual segue os tokens e a documentação do design system.
- RED observado antes do código de produção e evidência registrada nesta spec e
  no PLAN.
- `npm test`, testes E2E relevantes, `npm run build` e `git diff --check` passam.

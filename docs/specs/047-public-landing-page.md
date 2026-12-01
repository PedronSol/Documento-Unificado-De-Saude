# Landing page pública do DUS

## Status

DONE — aprovada em 2026-12-01; implementação em `codex/public-landing-page-dus`, [PR #19](https://github.com/PedronSol/Documento-Unificado-De-Saude/pull/19).

## Contexto e problema

A rota `/` apresentava o login e a primeira integração redesenhou a landing
original. A página original está no repositório `0williane0/Landing-Page-DUS` e
em `https://landing-page-dus.vercel.app/`; ela é a referência aprovada pelo
grupo para o mesmo produto.

## Objetivo

Integrar em `/` a landing original publicada em
`https://landing-page-dus.vercel.app/`, preservando fielmente sua composição,
copy, tipografia, cores, assets e interações. Apenas os destinos dos CTAs são
adaptados para as rotas da aplicação.

## Regras

1. `/` integra o conteúdo original do repositório
   `0williane0/Landing-Page-DUS`, sem redesenhar seções ou substituir elementos
   visuais.
2. Mantém layout, copy, ícones, screenshots, fontes, cores, menu móvel,
   navegação por âncoras e stepper/carrossel como aparecem na referência.
3. Os CTAs de criação de conta que apontavam à URL de produção da aplicação
   passam a apontar para `/register`, mantendo a navegação na mesma origem.
   O link “Entrar” fica ao lado do CTA “Criar meu DUS” na barra superior; “Já
   tenho conta” fica abaixo do CTA principal da hero. Ambos apontam para `/login`.
4. O menu móvel informa corretamente `aria-expanded`, fecha após escolha de
   link, permite uso por teclado e fecha com Escape, sem alteração visual.
5. `/login` apresenta a experiência de login atualmente em `/`, sem alterar
   autenticação, sessão ou integração Google. Login, cadastro e sessão existentes
   permanecem operacionais.
6. Os screenshots e dados demonstrativos são os mesmos ativos da landing
   original e aparecem somente em `/`.
7. A interface mantém responsividade original e permanece utilizável de 320 px
   até desktop, sem overflow
   horizontal; links e controles têm foco visível e alvo interativo de 44 px.
8. A landing não faz requisições à API, não lê sessão e não
   altera cache do service worker.
9. Metadata da rota pública descreve o produto.

## Cenários de aceitação (Given/When/Then)

- Given visitante anônimo, When abre `/`, Then vê o conteúdo e a composição da
  landing original e nenhuma chamada clínica/autenticada é iniciada.
- Given visitante, When escolhe “Criar meu DUS” em qualquer seção, Then navega
  para `/register` na mesma aplicação.
- Given visitante com conta, When escolhe “Entrar” na barra superior ou “Já
  tenho conta” abaixo do CTA principal, Then navega para `/login`.
- Given viewport móvel de 320 px, When navega pelo menu e pelas seções, Then
  consegue abrir/fechar o menu por teclado e toque, alcançar o conteúdo e não há
  overflow horizontal.
- Given viewport desktop ampla, When abre `/`, Then a estrutura e a aparência
  correspondem à referência publicada.
- Given visitante, When abre o menu e usa Escape, Then o menu fecha, atualiza
  `aria-expanded` e devolve foco ao controle.

## Contratos

- Rotas: `/` landing pública, `/login` formulário de autenticação atual,
  `/register` cadastro existente.
- API: nenhum endpoint novo ou alterado.
- Assets: arquivos locais versionados em `frontend/public/`.
- Estado: nenhum estado clínico ou sessão consumido pela landing.

## Erros e limites

- Assets da landing são locais; se um asset falhar, conteúdo e CTAs permanecem
  utilizáveis.
- CTA de cadastro tem destino interno explícito; `/` não redireciona baseado em
  estado de sessão.

## Segurança e privacidade

- Reutilizar os screenshots exatos que já pertencem à landing pública indicada
  pelo usuário; eles não entram em rotas clínicas autenticadas.
- Não incluir dados pessoais ou clínicos em URL, analytics ou logs.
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

- **RED inicial:** o teste falhou ao importar `/login`, ainda inexistente; está
  registrado no commit `1f9d027`.
- **RED da correção visual:** os testes atualizados para a copy e estrutura
  originais falharam na landing redesenhada: o texto da hero e `#mobileNav`
  estavam ausentes.
- **GREEN:** 370 testes unitários passaram. Playwright passou 13 cenários de
  landing (320 px e 1366 px), login e PWA. `npm run build` gerou `/` e `/login`.
- O host anuncia Ubuntu 26.04, que não é suportado pelo instalador de browsers
  desta versão do Playwright. A regressão foi executada usando o Google Chrome
  instalado no host, pela opção `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

## Critérios de aceite

- Todos os cenários acima implementados e cobertos.
- `/` e `/login` funcionam em sessão anônima, e login existente não muda.
- Visual corresponde à landing original, com o CSS isolado da aplicação clínica.
- RED observado antes do código de produção e evidência registrada nesta spec e
  no PLAN.
- `npm test`, testes E2E relevantes, `npm run build` e `git diff --check` passam.

# Ajustes de abertura do drawer clínico no móvel

## Status

DONE — os três ajustes foram definidos diretamente pelo usuário, que solicitou
ver o resultado somente ao final. Branch `codex/mobile-drawer-fixes`, criada da
`origin/develop` após o merge da spec `047`.

## Contexto

O botão móvel de `ClinicalSectionNavigation` apresenta uma tarja clara com o
texto genérico “Seções da saúde” ou “Seções do prontuário”, além do nome da seção
ativa. A navegação depende desse botão; o ícone D no cabeçalho ainda leva à
página inicial. O drawer aparece sem gesto de arraste nem animação própria.

## Regras

1. No móvel e em dispositivo touch, o acionador exibe visualmente apenas o nome
   da seção atual e um ícone de menu. Remove borda, fundo de tarja e o texto
   genérico do acionador. Mantém alvo mínimo de 44 px, nome acessível que
   identifica a ação e a seção atual, foco visível e truncamento seguro em
   320 px. O título genérico continua dentro do drawer para orientação.
2. Arrastar da borda esquerda para a direita em uma página com navegação clínica
   abre o mesmo drawer. O gesto começa nos primeiros 32 px da viewport e exige
   deslocamento horizontal de pelo menos 64 px, predominante sobre o vertical;
   a rolagem vertical e toques comuns não abrem o menu. Arrastar o drawer para
   a esquerda fecha o menu. O gesto opera apenas em dispositivos touch e apenas
   quando o acionador móvel está visível.
3. A entrada e a saída do drawer usam animação de deslocamento e overlay com os
   tokens de movimento do design system. Com `prefers-reduced-motion: reduce`,
   o menu abre e fecha sem animação. Escape, backdrop, botão de fechar e seleção
   de seção continuam funcionando e preservam retorno de foco.
4. Nas páginas que montam `ClinicalSectionNavigation`, o ícone D do cabeçalho
   abre o mesmo drawer em layout móvel/touch. O controle é um botão com nome
   acessível. Em desktop e nas demais páginas, o cabeçalho mantém o link para
   `/home`. O texto DUS permanece como identificação da aplicação.
5. A navegação desktop por tabs e o contrato de dados clínicos não mudam. Não
   há persistência, chamada de API nem mudança de rota ao abrir o drawer.

## Cenários Given/When/Then

- **Título atual:** Dado o painel do paciente em 320 px na seção Vacinas,
  quando o drawer está fechado, então o acionador mostra “Vacinas” sem a tarja
  nem “Seções da saúde”, e seu nome acessível anuncia a abertura do menu.
- **Arraste válido:** Dado um dispositivo touch em 320 px, quando a pessoa
  arrasta da borda esquerda predominantemente para a direita, então o drawer
  abre com transição e seu conteúdo fica acessível.
- **Arraste inválido:** Dado o painel em 320 px, quando a pessoa rola
  verticalmente ou inicia o arraste longe da borda, então o drawer permanece
  fechado.
- **Fechar por arraste:** Dado o drawer aberto, quando a pessoa o arrasta para
  a esquerda, então ele fecha e o foco retorna ao acionador.
- **Ícone DUS:** Dado o painel do paciente ou prontuário no móvel, quando a
  pessoa toca o ícone D do cabeçalho, então abre o mesmo drawer sem navegar.
  Em desktop ou página sem seções clínicas, o link mantém `/home`.
- **Movimento reduzido:** Dado `prefers-reduced-motion: reduce`, quando o menu
  abre ou fecha, então não há animação de translação/opacity.

## Contratos, erros e segurança

- Sem alterações em API, banco, autenticação, autorização ou rotas existentes.
- O ícone D só vira acionador se o drawer clínico estiver montado e visível; não
  expõe ações ou dados de outro contexto de paciente.
- Gestos cancelados, toques com múltiplos dedos, arraste vertical e mouse não
  causam abertura acidental.
- A ação de fechar e o foco continuam operáveis sem gesto, via teclado.

## Não objetivos

- Redesenhar o seletor de contexto inferior, a landing page ou menus admin.
- Criar uma navegação global nova para páginas sem seções clínicas.
- Alterar conteúdo, ordem, URL ou estado das seções.

## Testes e aceite

- Confirmar RED antes do código e GREEN após cada ajuste; manter regressão
  de paciente, dependente e médico.
- Playwright com toque real em 320 px e 768 px, mais desktop amplo; conferir
  arraste, abertura pelo D, Escape, foco, geometria e ausência de overflow.
- Vitest afetado, build, `git diff --check` e worktree limpa ao concluir.
- Documentar evidência e referência do commit/PR no roadmap.

## Evidência TDD

| Ciclo | RED | GREEN | Refactor |
|---|---|---|---|
| Acionador e ícone D | Playwright: título, botão D e prontuário falharam por controles ausentes (`/tmp/dus-mobile-drawer-red.log`) | Paciente e médico passaram em 320 px; desktop preservou tabs/link (`/tmp/dus-mobile-drawer-targeted.log`) | Acionador e shell compartilham o mesmo callback de abertura, com foco de retorno preservado |
| Gestos e movimento | Playwright: arraste e movimento reduzido falharam antes dos listeners e animações (`/tmp/dus-mobile-drawer-red.log`) | Arraste válido/inválido, fechamento reverso e movimento reduzido passaram (`/tmp/dus-mobile-drawer-targeted.log`) | Transições usam tokens existentes; gesto ignora rolagem vertical e evita navegação de histórico do browser |

Regressão: 70/77 E2E passaram na primeira rodada. Os sete restantes eram testes
anteriores com rota/estado de seção desatualizados; após corrigir os cenários,
7/7 passaram em nova rodada. Vitest: 377/377 passaram. O build de produção
passou. Inspeção Playwright em 320 e 1280 px confirmou geometria, foco e
ausência de overflow. Implementação e ciclo TDD: `c71ab3f`.

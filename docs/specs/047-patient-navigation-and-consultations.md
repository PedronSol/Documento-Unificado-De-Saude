# Navegação clínica, consistência visual e registro de consultas

## Status

IMPLEMENTED — usuário autorizou iniciar a implementação após inspeção interativa
com Playwright em MCP; entrega validada em 2026-12-01 (`7640e5f`).

## Dependências

- Specs `030-medical-panel.md`, `031-interface-design-system.md`,
  `032-mobile-context-dock.md`, `037-frontend-organization.md` e
  `038-list-pagination.md`, implementadas.
- Specs `040-health-summary-sharing.md`, `042-usability-feedback-registration-summary.md`,
  `045-document-inline-opening.md` e `046-doctor-medical-alerts.md`, implementadas.
- Padrões de autorização e auditoria clínica da spec `005`.

## Contexto e problema

Uma inspeção dos fluxos E2E com Playwright encontrou que o dashboard do paciente
monta todos os módulos clínicos e administrativos em uma única coluna. Aumentar
vacinas, marcadores e documentos prolonga a página e dificulta encontrar uma
seção. Os cards do histórico de vacinação também usam cores, raios, sombras e
espaçamento próprios, diferentes dos tokens e superfícies usados pelas demais
seções.

Na inspeção interativa em 320 × 780 px, o painel do paciente com apenas 20
vacinas renderizadas mediu 6598 px de altura (6982 px após gerar o QR), e os
controles do card de vacina mediram aproximadamente 29 × 29 px. O prontuário
médico com 40 vacinas mediu 6356 px e não apresentou ação para registrar
consulta. O cadastro mediu 1832 px; o erro de confirmação de senha e foco
funcionaram corretamente. A largura do documento permaneceu em 320 px.

O prontuário médico também é uma página longa, sem navegação entre seções. Ele
não oferece registro de consultas; médicos precisam de uma ficha organizada e
um histórico cronológico associado ao paciente.

Os fluxos de cadastro e de acesso temporário já funcionam, mas precisam de uma
hierarquia visual e orientação mais claras em telas pequenas e amplas, mantendo
os contratos e as salvaguardas existentes.

## Objetivos

- Uniformizar cards de vacinação do paciente e do médico com o design system e
  os componentes reutilizáveis.
- Permitir navegação direta entre seções do paciente: drawer acessível em telas
  pequenas/touch e tabs em desktop com ponteiro fino a partir de 1200 px.
- Limitar o crescimento vertical de coleções clínicas extensas dentro do painel
  da seção ativa, mantendo busca, filtros, total, paginação e controles acessíveis.
- Organizar o prontuário médico por navegação equivalente, com acesso rápido às
  seções e preservação do contexto do paciente.
- Melhorar a hierarquia, orientação e feedback de cadastro e acesso temporário
  sem mudar validações, autenticação, permissões nem payloads atuais.
- Permitir ao médico registrar uma consulta estruturada e consultar o histórico
  cronológico no prontuário autorizado.

## Não objetivos

- Alterar as regras de acesso temporário, duração de duas horas, campos do QR ou
  a política de não armazenar o token/link em storage.
- Alterar contratos de cadastro local, ativação de conta, Google, senha ou CPF.
- Mudar contratos existentes de vacinas, alertas, marcadores e documentos.
- Criar agenda, horários, lembretes, faturamento, prescrição, assinatura,
  teleconsulta ou integração com sistemas externos.
- Permitir que paciente ou responsável edite/apague registros de consulta.
- Expor prontuário ou consultas à role administrativa, ao paciente sem vínculo
  autorizado, ou ao público do compartilhamento temporário.
- Redesenhar áreas sem relação com os fluxos listados nesta spec.

## Regras de negócio e interface

### Navegação das seções

1. O dashboard próprio e o dashboard de dependente usam a mesma navegação e os
   mesmos componentes de domínio. A navegação mantém as seções existentes:
   compartilhamento, equipe/guarda, alertas, marcadores, documentos e vacinas.
   Uma seção agrupada pode conter mais de um módulo atual, sem ocultar ações.
2. Em viewport menor que 1200 px ou em dispositivo touch, um botão no topo
   do conteúdo abre um drawer lateral acessível com nome e ícone de cada seção.
   O drawer usa diálogo modal, fecha com Escape, clique no backdrop ou seleção,
   prende o foco enquanto aberto e devolve o foco ao botão que o abriu.
   Após escolher uma seção, a navegação é trazida para perto do topo visível,
   abaixo do cabeçalho sticky, para expor o início do conteúdo selecionado.
   Fechar por Escape preserva a posição de rolagem.
3. Em desktop com ponteiro fino/hover a partir de 1200 px, as seções são tabs
   acessíveis. Setas movem a seleção conforme o padrão do componente; `Tab`
   entra no painel. Tabs quebram em mais de uma linha quando necessário, sem
   rolagem horizontal.
4. Somente um painel de seção fica montado/visível por vez, reduzindo a extensão
   da página e evitando carregar recursos de seções fora de contexto. A seção
   inicial é o perfil/primeira seção pertinente. A troca de seção não altera a
   URL, não limpa o contexto de dependente e não persiste em storage.
5. Coleções longas no painel ativo ficam em uma região rolável com altura máxima
   de 32 rem (token semântico novo no design system). A região recebe nome
   acessível e é teclado-rolável quando houver overflow. Busca, filtros,
   contadores, sentinela e botão `Carregar mais` permanecem dentro da região;
   carregar mais não aumenta a altura do painel nem desloca a navegação.
6. A lista continua usando o contrato paginado atual (`page_size` padrão 20,
   tamanhos 10/20/50/100 e ordenação atual). Não há busca de todos os itens no
   cliente. A rolagem infinita existente observa o fim da região rolável, e o
   botão acessível continua disponível.
7. Ao mudar viewport, a seção atualmente ativa é preservada. A navegação e a
   região rolável não criam overflow horizontal a 320 px nem cobrem o dock de
   contexto existente.

### Consistência visual e fluxos de acesso

8. Cards de vacina do paciente e do médico usam tokens `--ds-*` e primitives
   existentes (`Card`, `Badge`, `Button` quando aplicável). Estado aplicada,
   pendente ou atrasada combina texto e ícone; verde representa somente estado
   clínico positivo/sucesso. Alvos de edição e remoção medem pelo menos 44 px.
9. O cadastro local/Google e a ativação de conta recebem hierarquia coerente
   entre identificação, dados pessoais e envio; explicações aparecem junto ao
   campo/ação correspondente. A interface preserva rótulos, obrigatoriedade,
   CPF mascarado, confirmação de senha, erros e payload atual.
10. O compartilhamento informa de forma visível os dados incluídos, prazo,
    disponibilidade pública para quem possui o link, estado ativo/expirado e
    ações de copiar/cancelar. Confirmações e erros continuam explícitos e
    acessíveis. Nenhum token/link é acrescentado a storage, logs ou dados
    retornados após recarga.
11. Componentes e estilos novos ficam nas features existentes e consomem
    tokens semânticos. O limite de altura da coleção é adicionado a
    `frontend/styles/design-tokens.css` e explicado em `docs/design-system.md`;
    `app/globals.css` continua somente como índice de imports.

### Registro de consultas

12. Somente médico verificado/ativo com acesso autorizado ao paciente por
    vínculo/grupo ativo pode criar e consultar as consultas desse paciente.
    Cada requisição revalida autorização no backend; esconder ações não é
    controle de acesso.
13. Uma consulta contém `consultation_id`, `patient_id`, `doctor_user_id`,
    `occurred_at` (data/hora UTC), `chief_complaint` (motivo/queixa),
    `assessment` (avaliação), `conduct` (conduta) e `follow_up_plan` (plano de
    acompanhamento). Campos textuais são obrigatórios, trimados, não vazios e
    limitados a 4000 caracteres cada; data/hora obrigatória e não futura.
14. Criar é append-only: não há edição nem exclusão pela interface nesta
    entrega. A resposta sempre exibe autoria médica e data/hora localizadas. A
    ordem do histórico é `occurred_at DESC, consultation_id DESC`.
15. O POST e seu evento append-only de auditoria `medical.consultation_created`
    são atômicos na mesma transação. O evento registra ator, paciente, recurso e
    data/hora; não registra o texto integral da queixa, avaliação, conduta ou
    plano em snapshots/logs.
16. Consultas são retornadas somente pelas rotas médicas autorizadas. Não são
    incluídas em `/me`, no resumo QR/public sharing, no diretório admin nem em
    respostas públicas. Falha de autorização responde `403` sem consulta a
    registros de consulta. Paciente sem vínculo recebe o estado de acesso já
    existente do prontuário.
17. A seção `Consultas` do prontuário mostra o histórico, estado vazio, erro e
    retry. O formulário `Registrar consulta` usa campos rotulados e instruções
    breves; após sucesso, insere o novo registro no topo, limpa o formulário e
    anuncia confirmação sem mover foco de forma inesperada.

## Cenários de aceitação

### Cenário: navegar por tabs no desktop

Dado um médico ou paciente em desktop com ponteiro fino em 1280 px
Quando seleciona uma tab de seção
Então somente o painel escolhido fica exposto
E as teclas de seta e `Tab` permitem navegar pelas tabs e pelo painel.

### Cenário: navegar por drawer em mobile

Dado um paciente em viewport de 320 px ou dispositivo touch
Quando abre o seletor de seções e escolhe `Vacinas`
Então o drawer fecha, o foco retorna ao acionador e o histórico aparece
E a largura do documento continua em até 320 px.

### Cenário: limitar rolagem da coleção

Dado que a seção de vacinas contém mais de 20 registros
Quando a pessoa carrega a seção em viewport de 320 px e 1280 px
Então a coleção mantém altura máxima de 32 rem e rola internamente
E filtros, `Carregar mais`, teclado e contagem permanecem utilizáveis.

### Cenário: consistência visual das vacinas

Dado um histórico com vacina aplicada, pendente e atrasada
Quando paciente ou médico abre a seção
Então cada card consome tokens do design system, mostra texto e ícone do estado
E controles interativos têm alvo mínimo de 44 px.

### Cenário: salvar cadastro e acesso temporário

Dado que a pessoa está no cadastro ou compartilhamento temporário
Quando usa a versão de 320 px ou viewport ampla
Então identifica a sequência, os dados requeridos, o prazo e o efeito da ação
E os contratos e proteções atuais continuam válidos.

### Cenário: médico registra consulta autorizada

Dado um médico verificado com vínculo ativo ao paciente
Quando envia data/hora e os quatro campos clínicos válidos
Então recebe `201` com autoria, identificador e data da consulta
E a nova consulta aparece no topo do histórico após a operação atômica.

### Cenário: rejeitar registro inválido

Dado que falta um campo, um campo contém apenas espaços, excede 4000 caracteres
ou a data é futura
Quando o médico envia a consulta
Então recebe `422` e nenhum registro nem evento de auditoria é criado.

### Cenário: negar médico sem autorização e admin

Dado médico sem vínculo ativo ou usuário admin
Quando tenta criar ou consultar a consulta pela URL/API
Então recebe `403` antes de consultar os dados de consulta.

### Cenário: não vazar consultas no compartilhamento

Dado um resumo QR ativo
Quando o destinatário público consulta o resumo
Então não recebe consultas, autoria médica, queixa, avaliação, conduta nem plano.

## Contratos afetados

### API proposta

- `GET /medical/patients/{patient_id}/consultations` — endpoint autenticado,
  médico autorizado, paginação por contrato da spec `038` (20 padrão; 10, 20,
  50 ou 100; total e `has_next`). Retorna somente registros do paciente
  autorizado.
- `POST /medical/patients/{patient_id}/consultations` — endpoint autenticado,
  médico autorizado; body contém `occurred_at`, `chief_complaint`, `assessment`,
  `conduct`, `follow_up_plan`; `201` retorna o item com `consultation_id`,
  `patient_id`, `doctor_user_id`, `doctor_name` e campos do registro.
- `401` para sessão ausente/expirada; `403` para role ou vínculo não autorizado;
  `404` para paciente inexistente conforme o contrato atual; `422` para payload
  inválido; `503` para indisponibilidade persistente do banco.
- Nenhuma rota existente de cadastro, vacinas, QR-code ou resumo público muda.

### Dados

- Nova tabela forward-only `medical_consultations`, FK para paciente e usuário
  médico, campos listados na regra 13 e índices por `(patient_id, occurred_at,
  consultation_id)`.
- Apagar/editar não faz parte desta spec. Retenção segue o padrão clínico
  existente; nenhuma migration aplicada é alterada.

## Segurança e autorização

- Autenticação, role médica verificada/ativa e vínculo de grupo são validados
  pelo backend em todas as leituras e gravações.
- Identificador de paciente fornecido pelo cliente não concede acesso.
- Auditoria não armazena o texto clínico; a tabela da feature armazena os campos
  somente no banco clínico autorizado.
- Role admin, pacientes, responsáveis e links públicos não podem ler ou criar
  consulta por esta API.
- Conteúdo não entra em Zustand, local/session storage, service worker ou URL.

## Casos de erro e limites

- Falha de leitura não remove as demais seções já renderizadas; erro apresenta
  retry.
- Falha de POST mantém os campos para correção/reenvio e exibe mensagem sem
  apagar conteúdo; resposta `401` encerra a sessão pelo fluxo existente.
- Limites textuais e validação de data são aplicados tanto no cliente quanto no
  schema Pydantic/backend.
- Overflow interno funciona com teclado, touch, zoom e reduced motion; não há
  overflow horizontal nem controle coberto pelo dock de contexto.

## Estratégia de testes

- Playwright E2E em 320 px, 768 px touch, 1199 px, 1200 px desktop e 1440 px,
  incluindo drawer, tabs, rolagem interna, mudança de seção, registro e erros.
- Vitest/Testing Library para navegação, diálogo drawer, card de vacina e
  formulário/estado vazio de consultas.
- Backend pytest para validação de schemas, autorização positiva/negativa,
  inexistência de consulta antes da autorização, paginação e atomicidade da
  auditoria.
- Primeiro teste de cada fatia RED confirmado antes da implementação de
  produção; depois GREEN e REFACTOR.
- Regressão dos fluxos Playwright existentes de cadastro, compartilhamento,
  vacinação, prontuário, documentos, dependentes e acesso por papéis.

## Evidência TDD

| Ciclo | Teste RED | Implementação GREEN | Refactor | Referência |
|---|---|---|---|---|
| Baseline de inspeção | Playwright 61/61 passou em Chrome do sistema; sem teste novo | — | — | Branch `codex/ui-ux-patient-flows`, base `develop` |
| Navegação, vacinas, cadastro, compartilhamento e ficha | 5 cenários E2E novos falharam pelos controles e seções ausentes; testes unitários anteriores precisaram navegar para o painel ativo | 5/5 E2E e 66/66 unitários afetados; depois 68/68 E2E e 367/367 unitários | Reuso de Card, Badge, Button e navegação compartilhada; coleções limitadas por token | `frontend/tests/patient-section-navigation.spec.ts` |
| API de consultas | Testes falharam por schema/rotas ausentes | 6/6 testes de consulta, incluindo criação/listagem e auditoria em MySQL real | Autorização antes de ler registros, transação única e payload de auditoria sem texto clínico | `backend/__tests__/test_medical_consultations.py` |
| Primeira dobra da ficha móvel | RED: formulário começava em y=778,7 px (limite esperado <500 px) | GREEN: seleção no drawer aproxima a seção do topo e conserva foco no acionador | Altura do cabeçalho e margem de rolagem centralizadas em tokens | Teste `médico navega pelo prontuário` |
| Estado da vacina médica | RED: badge sem ícone (`0` SVG; esperado `1`) | GREEN: ícone específico para aplicada, pendente e atrasada | Ícones compartilhados da biblioteca existente | Teste `médico navega pelo prontuário` |
| Migration `0017` | Dois testes de integração falharam porque ainda esperavam `0016` | Ambos passaram com expectativa e tabela de consultas atualizadas | Migration forward-only, sem editar versões aplicadas | `backend/__tests__/test_migrations_integration.py` |

Validação final: 343 testes de backend com MySQL 8 real, 367 testes unitários
de frontend, 68 cenários Playwright em Chrome do sistema e `npm run build`.
O cenário de erro do formulário foi repetido isoladamente após a regressão
completa e confirmou preservação dos campos e reenvio bem-sucedido.

## Critérios de conclusão

- [x] Spec revisada e aprovada antes de código de produção.
- [x] Navegação por seções e coleções com limite interno funciona em mobile,
      touch e desktop.
- [x] Cards de vacina seguem tokens e componentes compartilhados.
- [x] Cadastro e acesso temporário são claros e mantêm os contratos.
- [x] Médico registra e consulta histórico de consulta com autorização e
      auditoria.
- [x] Testes RED/GREEN/REFACTOR e regressões aprovados.
- [x] Design system, roadmap e evidência de commit/PR sincronizados.

## Decisões e observações para revisão

- O usuário aprovou a ficha estruturada com data, motivo/queixa, avaliação,
  conduta e plano de acompanhamento.
- Após solicitar inspeção interativa com Playwright MCP, o usuário autorizou
  iniciar a implementação. A inspeção foi concluída antes de escrever código.
- Proposta de navegação usa tabs somente a partir de 1200 px com ponteiro fino;
  telas menores e dispositivos touch usam drawer lateral.
- Proposta de limite é `32 rem` de altura para a área rolável de cada coleção,
  deixando a seção/página e navegação estáveis enquanto a lista cresce.
- As consultas são append-only nesta entrega; edição e exclusão ficam para
  spec própria se houver necessidade.

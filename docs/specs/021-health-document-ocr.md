# OCR e Revisão de Documentos de Saúde

## Status

IMPLEMENTED

## Dependências

- Step 11 e spec `020-secure-document-storage.md` concluídos; documentos já
  possuem status reservado para `processing`, `needs_review`, `confirmed` e
  `failed`.
- Step 12 do roadmap.
- Revisar a CI do Step 14 e o ambiente Railway do Step 16 antes de integrar o
  engine OCR.

## Contexto e problema

Com o armazenamento seguro concluído, o paciente precisa extrair dados de
exames, revisar leituras incertas e confirmar explicitamente o que entrará no
histórico clínico. O processamento será assíncrono; dados extraídos permanecem
rascunho até a confirmação do paciente.

## Objetivos

- Processar OCR fora da requisição de upload.
- Exibir confiança e exigir revisão de campos duvidosos.
- Permitir correção antes da confirmação.
- Vincular biomarcadores confirmados ao documento original.
- Preservar o documento original quando o processamento falhar.
- Evitar que texto de OCR ou campos extraídos apareçam em logs e auditoria.

## Não objetivos

- Diagnóstico automático ou interpretação clínica.
- Substituição do documento original.
- Recomendações clínicas automáticas.
- Alterar as regras de armazenamento, download ou remoção do Step 11.
- Enviar documentos a um serviço externo sem aprovação explícita de privacidade
  e configuração documentada.

## Regras de negócio e técnicas propostas para revisão

1. Upload permanece independente do OCR; uma solicitação de processamento
   enfileira trabalho persistido em MySQL e responde sem executar OCR na
   requisição HTTP.
2. O worker reivindica jobs de forma concorrente segura e suporta retomada após
   falha sem duplicar extrações ou resultados confirmados.
3. Um documento removido, alheio, ou em estado diferente de `uploaded` não pode
   iniciar processamento. A autorização é revalidada antes de liberar extração,
   correção e confirmação.
4. Estados permitidos do documento são `uploaded` → `processing` →
   `needs_review` ou `failed`; confirmação leva `needs_review` a `confirmed`.
   Jobs repetidos não regridem nem sobrescrevem estados finais.
5. Dados extraídos são rascunho até confirmação explícita do paciente adulto
   titular. Baixa confiança exige que o campo seja revisado ou corrigido antes
   da confirmação; alta confiança ainda requer confirmação explícita.
6. Correções preservam separadamente o valor OCR original, o valor confirmado
   pelo usuário e a origem; cada alteração é auditada sem registrar o conteúdo
   integral do documento.
7. O modelo inicial de resultado é uma observação quantitativa: nome do exame,
   valor numérico decimal, unidade textual, data da coleta opcional e faixa de
   referência textual opcional. Nenhuma faixa é interpretada como normalidade e
   nenhum diagnóstico é derivado. Campos que não possam ser representados com
   segurança ficam fora do rascunho confirmável.
8. Limite inicial de confiança: campos com confiança menor que `0.90` exigem
   revisão explícita. A confiança serve somente para priorizar revisão, não para
   afirmar validade clínica; a interface deve explicar essa limitação.
9. Confirmação cria observações vinculadas ao documento e ao paciente em uma
   transação, com chave idempotente por documento e campo confirmado. Repetir a
   confirmação retorna o resultado existente sem duplicar observações.
10. O paciente adulto consulta observações confirmadas em `GET /me/observations`,
    ordenadas por data de coleta decrescente (sem data por último) e criação
    decrescente. A resposta informa se o documento de origem segue disponível
    ou foi removido; não inclui texto OCR bruto.
11. Falha de OCR preserva arquivo e metadados originais, define estado `failed`
    e armazena código de erro sanitizado; conteúdo extraído e texto integral não
    entram em logs ou snapshots de auditoria.
12. Exclusão lógica do documento não apaga observações confirmadas; a origem
    passa a indicar documento removido, sem expor seu conteúdo por essa
    referência. Retenção e exclusão definitiva seguem a política do Step 11.
13. O primeiro engine será local e substituível por configuração no composition
    root; nenhum arquivo ou texto clínico sai do ambiente da aplicação nesta
    entrega. Engine sem suporte à língua ou ao formato retorna falha controlada.

## Cenários de aceitação propostos

### Cenário: OCR bem-sucedido

Dado um documento próprio no estado `uploaded`
Quando o worker processa o arquivo com sucesso
Então o documento passa por `processing` e chega a `needs_review`
E o paciente pode consultar os campos extraídos e suas confianças.

### Cenário: corrigir dado extraído antes de confirmar

Dado que o OCR leu incorretamente um valor de glicemia
Quando o paciente corrige para `98 mg/dL`
Então o rascunho mantém o valor OCR original e o valor corrigido
E nenhum dado entra no histórico até a confirmação explícita.

### Cenário: baixa confiança

Dado que existem campos abaixo do limite
Quando o paciente abre a revisão
Então vê os campos destacados e a confiança correspondente
E não pode confirmar sem marcar cada campo de baixa confiança como revisado ou
corrigi-lo.

### Cenário: falha do OCR

Dado um documento armazenado e íntegro
Quando o OCR falha
Então o documento passa para `failed`
E o arquivo original continua disponível conforme a autorização do Step 11.

### Cenário: consultar resultados confirmados

Dado um paciente adulto com observações confirmadas de exames
Quando consulta `GET /me/observations`
Então recebe valores, unidades, datas e faixas de referência registradas
E cada observação informa se o documento de origem está disponível ou foi
removido
E nenhuma extração pendente ou não confirmada aparece no histórico.

## Contratos propostos

```text
POST /me/documents/{document_id}/extraction        # enfileira OCR
GET  /me/documents/{document_id}/extraction        # estado e rascunho
PUT  /me/documents/{document_id}/extraction        # corrige rascunho
POST /me/documents/{document_id}/confirm           # confirma observações
GET  /me/observations                               # histórico confirmado
```

Os schemas concretos de request/response e códigos de erro serão fechados antes
do primeiro teste RED. A tabela de observações clínicas será aditiva e não
reutilizará `health_markers`, que representa condições, alergias, diagnósticos e
medicações atuais, não resultados quantitativos de exames.

## Segurança e autorização

- Enfileirar, consultar, corrigir e confirmar exigem paciente adulto titular e
  ownership derivado da sessão; o contexto `X-Acting-Patient` não autoriza OCR
  em nome de dependente nesta entrega.
- O OCR trata arquivo e texto como dados não confiáveis.
- Texto integral não é enviado a logs nem à auditoria.
- Documento alheio ou removido nunca é processado ou retornado.
- Médico e admin não processam, corrigem nem confirmam OCR nesta entrega.
- O binário é lido por meio do armazenamento privado existente, sem URL pública
  ou persistência temporária fora do diretório controlado da aplicação.

## Estratégia de testes

- Worker fake para sucesso, baixa confiança e falha.
- Ownership positivo e negativo em extração, correção e confirmação.
- Correção e confirmação idempotente.
- Preservação do arquivo original em todas as falhas.
- Playwright para revisão e confirmação.

## Evidência TDD

| Ciclo | Teste RED | Implementação GREEN | Refactor | Referência |
|---|---|---|---|---|
| 1 | `test_migrations.py` falhou porque a revisão `0017` não existia; schemas/modelos e parser falharam antes dos módulos OCR; worker CLI falhou sem injeção de configuração. | Migration 0017, schemas, parser Tesseract e worker MySQL implementados; testes direcionados passaram. | Integração real confirmou migration, ownership, correção, idempotência, histórico e limpeza após remoção. | `backend/__tests__/test_health_document_ocr.py`; `backend/__tests__/test_migrations_integration.py` |
| 2 | Vitest de revisão e histórico falhou com controles/feature ausentes; teste de observações falhou antes da rota. | Painel de revisão, confirmação explícita e histórico foram implementados; 370 testes frontend passaram. | Playwright validou 320 px e 1280 px; build Next.js passou. | `frontend/tests/ocr-review.test.jsx`; `frontend/tests/health-observations.test.jsx`; `frontend/tests/login.spec.ts` |

## Critérios de conclusão

- [x] Spec aprovada e ambiente local verificado na imagem Railway; a CI completa
      do Step 14 permanece fora desta entrega.
- [x] Upload não aguarda OCR.
- [x] Falha do OCR preserva o arquivo original.
- [x] Observações somente nascem após confirmação.
- [x] Paciente consulta apenas observações confirmadas e a origem de cada uma.
- [x] Correção, confirmação e reprocessamento são idempotentes.
- [x] Nenhum conteúdo clínico é enviado a serviço externo ou incluído em logs.
- [x] Definition of Done atendida; lint indisponível por configuração local do
      ESLint, conforme registrado no roadmap.

## Decisões aprovadas

1. Iniciar com o modelo quantitativo inicial e os campos definidos na regra 7;
   resultados ficam sujeitos à revisão explícita e nenhuma interpretação é
   automatizada.
2. Aplicar `0.90` como limiar inicial, apenas para priorizar revisão humana; o
   escore do engine não representa validade clínica.
3. Adotar Tesseract 5 local com `por+eng` como primeira opção para texto
   impresso, após verificar empacotamento e consumo na CI e Railway. Seus
   escores por palavra podem informar triagem, mas não são tratados como
   confiança clínica nem como confiança calibrada por campo. Se amostras
   sintéticas e documentos de demonstração não forem lidos adequadamente,
   avaliar PaddleOCR local como alternativa antes de adicionar mais dependências.
4. Ao remover logicamente um documento, apagar texto OCR bruto, campos do
   rascunho e jobs pendentes/erro após a transação de remoção; não apagar
   observações já confirmadas. A referência dessas observações permanece como
   "documento de origem removido", sem título, texto nem acesso ao arquivo.
   Falha na limpeza deve ser repetível pelo mecanismo de limpeza do Step 11.

## Revisão de arquitetura e frontend

- Step 11 (spec `020`) já suporta os estados necessários e mantém o arquivo em
  armazenamento privado. A integração deve ser aditiva e preservar upload,
  abertura, download e remoção existentes.
- Step 13 fornece a organização por feature; a nova revisão pertence à feature
  de documentos do paciente e deve seguir o design system atual.
- Step 14 permanece pendente; a CI precisa executar testes do worker e do OCR
  fake antes de incluir o engine local no pipeline.
- Step 16 já possui deploy inicial no Railway; antes de aprovar a implementação,
  confirmar recursos e limites para executar o worker local como thread daemon
  do serviço backend, compartilhando o mesmo volume privado sem bloquear o loop
  HTTP. `create_app` mantém o worker opt-in para testes; a aplicação ASGI de
  produção inicia o worker no lifespan.

## Opções de engine avaliadas

| Opção | Uso adequado | Vantagens | Custos/limites | Decisão |
|---|---|---|---|---|
| Tesseract 5 | Texto impresso em imagens; PDFs precisam ser renderizados ou tratados por camada própria | Open source Apache 2.0, engine nativo pequeno, idiomas instaláveis como pacotes e confiança por palavra | Qualidade depende da imagem; confiança não é calibração clínica nem confiança de campo; PDF exige etapa de renderização | Recomendado para início, com `por+eng` e revisão humana |
| OCRmyPDF + Tesseract | PDFs digitalizados que precisam de rotação, pré-processamento ou camada pesquisável | Resolve fluxo de PDF em alto nível e usa Tesseract | Acrescenta Ghostscript/pypdfium2, Tesseract e dependências; gera PDF pesquisável que não é necessário para o escopo inicial | Considerar apenas se o pré-processamento de PDF for insuficiente |
| PaddleOCR | Documentos com layouts variados e maior necessidade de reconhecimento multilíngue | Pipeline de detecção/reconhecimento, suporte a CPU e português | Runtime Python/modelos maiores e mais complexos para imagem/CI; testar consumo antes de adotar | Alternativa se Tesseract não cumprir qualidade mínima |

As opções foram comparadas com as documentações oficiais do
[Tesseract](https://github.com/tesseract-ocr/tessdoc/blob/main/Installation.md),
[OCRmyPDF](https://ocrmypdf.readthedocs.io/en/latest/installation.html) e
[PaddleOCR](https://www.paddleocr.ai/latest/en/version3.x/pipeline_usage/OCR.html).
Não se recomenda começar por serviço OCR externo: os documentos contêm dados
clínicos e a primeira versão não precisa transferi-los a terceiros.

# Comportamento da API do Alfaiate

Cada regra tem um ID citado no teste que a cobre. O formato dos dados está em `../contracts/`.

## Serviço e validação (B01)

| ID | Regra |
|---|---|
| R-API-001 | `GET /api/v1/health` devolve 200 com `{"ok":true,"apiVersion":1}`. |
| R-API-002 | Documento que segue o contrato é aceito e fica idêntico ao enviado: nada é removido, convertido ou preenchido. |
| R-API-003 | Documento fora do schema dá 422 `INVALID_DOCUMENT` (tamanho inexistente, campo extra, tipo errado). |
| R-API-004 | Nome da camisa ou texto de camada só com espaços dá 422 `INVALID_DOCUMENT`. |
| R-API-005 | Duas camadas com o mesmo ID dão 422 `INVALID_DOCUMENT`. |
| R-API-006 | JSON malformado ou vazio dá 400 `BAD_JSON`. |
| R-API-007 | JSON acima de 1 MiB dá 413 `TOO_LARGE`. |
| R-API-008 | Tipo de conteúdo não aceito dá 415 `UNSUPPORTED_MEDIA`. |
| R-API-009 | Rota inexistente ou endereço malformado dá 404 `NOT_FOUND`. |
| R-API-010 | Falha inesperada dá 500 `STORAGE_ERROR`, sem caminho de arquivo nem pilha na resposta. |
| R-API-011 | O erro de uma camada inválida aponta o campo errado daquela camada, seja ela de texto ou de imagem. |

## Banco (B02)

| ID | Regra |
|---|---|
| R-BD-001 | Na primeira abertura, o banco e a pasta dele são criados, com as tabelas `projects` e `assets`. |
| R-BD-002 | Fechar e abrir de novo mantém os dados, com acentos e bytes de imagem intactos. |
| R-BD-003 | Banco de versão mais nova que o programa é recusado, e o arquivo não é alterado. |
| R-BD-004 | Migração que falha no meio é desfeita por inteiro. |
| R-BD-005 | Nenhuma coluna aceita valor vazio (`NULL`). |
| R-BD-006 | Arquivo que não é um banco SQLite é recusado, e não é alterado. |
| R-BD-007 | O banco padrão é `dados/alfaiate.sqlite`, na raiz do projeto. |
| R-BD-008 | Encerrar a API fecha o banco e libera o arquivo. |

## Projetos (B03)

| ID | Regra |
|---|---|
| R-PRJ-001 | `POST /api/v1/projects` com documento válido dá 201 e o envelope `id`, `revision` 1, `updatedAt` em UTC e `document` idêntico ao enviado. |
| R-PRJ-002 | Cada criação gera um projeto novo com ID próprio, mesmo com documento igual (é assim que se duplica). |
| R-PRJ-003 | `GET /api/v1/projects/:id` devolve o mesmo envelope da criação, inclusive depois de reiniciar a API. |
| R-PRJ-004 | `GET /api/v1/projects/:id` de projeto inexistente dá 404 `NOT_FOUND`. |
| R-PRJ-005 | `GET /api/v1/projects` lista `id`, `name`, `revision` e `updatedAt`, do mais recente ao mais antigo, com empate resolvido por `id`. Sem projetos, devolve lista vazia. |
| R-PRJ-006 | Documento que cita imagem não cadastrada (referência, fundo ou camada) dá 422 `MISSING_ASSET`, e nada é gravado. |
| R-PRJ-007 | Documento inválido dá 422 `INVALID_DOCUMENT`, e nada é gravado. |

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

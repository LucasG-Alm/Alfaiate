# Alfaiate

Protótipo de um estúdio de criação de camisetas no navegador. A primeira versão apresenta três estudos gráficos originais. Compare as propostas, abra cada estampa e amplie os detalhes.

## Experimentar

Baixe o repositório e abra **index.html** no navegador. Funciona offline, sem instalação. Use as setas para navegar e Esc para voltar à comparação.

## Desenvolvimento

O protótipo usa HTML, CSS, JavaScript e SVG. O diretório [contracts](contracts/) contém o esquema JSON proposto para projetos editáveis. O protótipo visual ainda não lê esses arquivos.

Para testar o contrato com Node.js e npm, execute na raiz

```sh
npm install --no-save --package-lock=false ajv@8
node contracts/check.cjs
```

## Próximos passos

- Editar texto, posição e cor da estampa em 2D.
- Sincronizar painéis de arte com uma prévia 3D.
- Salvar projetos locais e comparar variações de corte e tamanho.

As ilustrações atuais são estudos visuais. A simulação de tecido e os moldes de produção ficam para etapas futuras.

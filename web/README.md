# Provador do Alfaiate

Carregue uma estampa pronta em PNG transparente, JPEG ou WebP e confira a projeção frontal em até três pessoas por vez. O arquivo permanece no aparelho. Escolha a cor da camisa, ajuste posição e escala, gire e salve uma imagem. A grade P/M/G/GG usa vínculos de referência definidos no navegador.

## Compilação privada

Node 24 e npm. A pasta local/ fica fora do Git. A máquina do projeto contém local/art.jpg para o exemplo e local/five0.json até local/five13.json com as malhas e texturas preparadas na ordem do catálogo da V5. Cada entrada reúne meta, meshes e mats. Os arquivos shirt0.png até shirt13.png são máscaras UV em escala de cinza, na mesma ordem. As máscaras foram estimadas em oito vistas por pessoa com SegFormer B2 Clothes (mattmdjaga) e revisadas nos contornos de gola, cabelo, alça e tatuagens. Os créditos de restore50 e os links originais acompanham a prévia.

Execute npm ci, npm run build e npm test dentro de web/. O teste abre dist/index.html no Edge sem interface e grava duas capturas em dist/. O HTML gerado abre offline. O clone público sem os dados locais não compila o provador completo.

Os controles alteram a projeção de uma imagem única. A camiseta já faz parte de cada modelo. O caimento é o da malha de cada pessoa, e o seletor aplica a mesma cor à região mascarada. A opção Cor original serve para conferir a textura de referência. A visualização usa luz e sombra do modelo.

# Prompt para o ChatGPT: mascote axolote em SVG

Cole o texto abaixo no ChatGPT (logado). Depois salve o SVG que ele devolver e me passe o arquivo (ou o código)
para eu integrar ao site no lugar do mascote atual (`js/mascot.js`).

```
Crie um mascote em SVG puro (um único arquivo, sem imagens externas, sem fontes, sem JavaScript): o AXOLOTE ROSA do Minecraft, no estilo visual do jogo.

Estilo: corpo e cabeça em blocos/caixas (voxel), com cantos retos e aparência de pixel art nítida (use shape-rendering="crispEdges"), em vista frontal levemente 3/4. Cabeça larga e achatada, olhos pequenos e pretos bem separados, sorriso largo e simples, três guelras em formato de folha/pena de cada lado da cabeça em rosa mais forte, quatro patinhas curtas e cauda larga com nadadeira.

Paleta: rosa claro #FFB3D6 (corpo), rosa médio #FF7FBF (sombra), rosa forte #FF4FA3 (guelras), branco para brilho dos olhos, contorno roxo escuro #3A1050. Segurando um pequeno cluster de cristais de ametista roxos (#A855F7, #C58BFF, #6D28D9).

Requisitos técnicos: viewBox="0 0 240 225" com fundo transparente. Organize em grupos com ids estáveis para eu animar cada parte com CSS depois: id="axolotl", id="body", id="head", id="gill-left-1", id="gill-left-2", id="gill-left-3", id="gill-right-1", id="gill-right-2", id="gill-right-3", id="eyes", id="mouth", id="tail", id="amethyst". Use apenas fill e stroke simples (sem filtros, sem blur, sem gradientes complexos; no máximo 1 gradiente linear por parte). Código limpo e comentado, com menos de 6 KB.

Devolva APENAS o código SVG dentro de um bloco de código.
```

## Dica

Se o resultado vier bom mas com pequenos defeitos (guelras desalinhadas, cor errada), peça ajustes em mensagens
curtas, por exemplo: "deixe as guelras mais largas e levemente inclinadas para cima".

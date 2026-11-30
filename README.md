# Cover Maker

O Cover Maker foi criado para ajudar quem gosta de PlayStation 2 e de outros videogames a montar capas personalizadas. A ideia é oferecer um editor local para criar artes para bibliotecas de jogos no OPL ou no PCSX2. A versão atual oferece modelos para PS2, e outras plataformas poderão ser adicionadas no futuro.

A prévia 3D da caixa já está disponível e ainda precisa de ajustes visuais.

## Funcionalidades

- Edição de capa, contracapa, lateral e disco, com prévia individual ou de todas as peças.
- Importação de imagens por arquivo ou arrastar e soltar, com ajustes de zoom, posição, rotação e enquadramento.
- Faixa superior padrão do PS2, selo opcional da bandeira do Brasil e título editável na lateral, com fundo branco ou transparente.
- Prévia da caixa 3D e do disco, com título próprio para a lateral 3D. Quando o fundo é transparente, a arte da capa continua pela lateral.
- Exportação em PNG ou JPEG, nas dimensões do Modelo OPL ou em um tamanho personalizado. O PNG preserva a transparência, e o JPEG preenche essas áreas com branco.

## Como usar

Baixe ou clone o repositório e abra [dist/index.html](dist/index.html) no navegador. Selecione uma peça, importe a imagem, ajuste o enquadramento e clique em **Exportar**. O editor funciona offline, sem instalação.

No Windows, baixe o executável portátil nas [releases](../../releases). A partir da versão 0.1.1, ele inicia um servidor acessível apenas pelo próprio computador e abre o editor no navegador padrão. Para encerrar o servidor, clique com o botão direito no ícone **Cover Maker** na bandeja do Windows e escolha **Sair**.

# FR32SURVIVAL

Site em HTML, CSS e JavaScript, com publicação no Netlify e os serviços existentes do Supabase.

## Prévia local

Execute `node tools/preview.cjs` e abra `http://127.0.0.1:4173`.

A prévia serve o site sem etapa de compilação. As rotas `/api/*` retornam uma indisponibilidade explícita nesse ambiente: os rankings e outras funções do servidor precisam do Netlify e das variáveis já documentadas em `NETLIFY_GUIDE.md`, `SUPABASE_GUIDE.md` e `SECURITY_SETUP.md`. O conteúdo público do Supabase continua sendo consultado quando a rede está disponível. Nenhuma credencial nova é necessária para visualizar o layout.

## Organização

- `index.html`: conteúdo preservado, nova entrada, navegação e painéis de conexão/exploração.
- `experience.css` e `experience.js`: apresentação, destinos independentes, modais, efeitos e inventário VIP no celular.
- `player-experience.css` e `player-experience.js`: painel de personagem com abas e filtros das estatísticas existentes.
- `script.js`: integrações, dados, autenticação, galerias e loja. A galeria local também funciona quando o Supabase está indisponível.
- `style.css`: componentes existentes dentro da camada CSS `legacy`, para compatibilidade com formulários, administração da conta e conteúdo dinâmico.
- `admin/` e `netlify/functions/`: painel e serviços existentes, preservados.

Todos os destinos mantêm links com hash. Exemplos: `#galeria`, `#rankings-jogadores?period=monthly`, `#perfil-jogador?player=Nick` e `#formulario?slug=nome`. O explorador pode ser aberto pelo menu, pela bússola ou pela tecla `/`. Escape fecha os painéis. Os efeitos respeitam a preferência de movimento do sistema e o controle na tela inicial.

## Verificações

Com Node.js instalado, execute `npm install` e `npx playwright install chromium`; depois, `npm test`.

As verificações iniciam uma prévia temporária e cobrem navegação, histórico, galeria com e sem serviços externos, seis planos VIP, carrinho, telas de acesso, conexão Java/Bedrock, teclado e cinco larguras de tela. Os testes usam dados simulados somente quando necessário e bloqueiam envios externos. Não fazem login, compra ou envio de formulário.

Para usar um Chrome já instalado: defina `PLAYWRIGHT_CHANNEL=chrome`. `PLAYWRIGHT_MODULE` permite apontar para uma instalação externa do Playwright.

O processo de publicação existente permanece sem compilação: raiz do repositório e funções em `netlify/functions`, conforme `netlify.toml`.

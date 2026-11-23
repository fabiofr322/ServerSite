# FR32SURVIVAL — site oficial (V2)

Site estatico em HTML, CSS e JavaScript (modulos ES, sem build), hospedado no Netlify, com banco e login no Supabase.

## Estrutura

O Netlify publica **somente a pasta `public/`**. Tudo o que esta fora dela (codigo das funcoes, SQL, docs,
testes, ferramentas e imagens originais) fica privado e nao e acessivel pela URL do site.

| Caminho | Publico? | Funcao |
|---|---|---|
| `public/index.html`, `public/css/`, `public/js/` | sim | Site (roteador por hash: `#/galeria`, `#/jogador/Nick`, `#/rankings`, `#/vip`, `#/conta`, `#/regras`, `#/equipe`, `#/votar`, `#/novidades`) |
| `public/admin/` | sim (exige login de admin) | Painel: anuncios, temporadas, fotos com upload, veteranos, produtos, regras, FAQ, equipe, votacao, moderacao, auditoria |
| `public/img/`, `public/icon/` | sim | Imagens otimizadas (WebP) e icone |
| `public/_headers`, `public/_redirects` | config | Cabecalhos de seguranca (CSP) e rotas `/api/*` (o Netlify nao serve estes dois arquivos) |
| `public/js/motion.js`, `mascot.js`, `icons.js` | sim | Animacoes, mascote (axolote) e icones |
| `netlify/functions/`, `netlify/lib/` | nao | API: `player-sync`, `verification-start`, `verification-confirm` |
| `supabase/migrations/` | nao | Schema do banco, numerado em ordem de execucao |
| `docs/` | nao | `PLUGIN_API.md`: contrato da API para o plugin Minecraft |
| `source-images/` | nao | Imagens originais (PNG, 94 MB); delas saem as copias de `public/img/` |
| `tools/`, `tests/` | nao | Previa local, otimizador de imagens, testes |

## Rodar localmente

```powershell
node tools/preview.cjs            # http://127.0.0.1:4173 serve so public/ (as rotas /api retornam 503 aqui)
npm test                          # testes das funcoes utilitarias
python tools/optimize-images.py   # depois de adicionar imagens em source-images/Images ou source-images/eventos
node tools/cdp-check.cjs          # teste de navegador real (Chrome): conteudo visivel, contadores, imagens, erros.
                                  # opcoes: --short (tela baixa), --mobile, --no-lenis
```

O site usa as copias WebP de `public/img/` (94 MB de PNG viraram cerca de 5 MB). Ao adicionar uma imagem nova,
coloque o original em `source-images/` e rode o otimizador. Todas as animacoes respeitam a preferencia
"reduzir movimento" do sistema.

## Verificacao em duas etapas (2FA)

O 2FA (app autenticador, TOTP) e exigido **pelo banco**, nao so pela tela (`supabase/migrations/007_enforce_mfa.sql`):

- Login so com senha gera uma sessao `aal1`; depois do codigo ela vira `aal2` (claim no token).
- Conta com 2FA ativo **nao escreve nada** (curtir, comentar, editar perfil, verificar jogador) em sessao `aal1`.
- Administradores precisam de `aal2` sempre (`is_admin()`), entao o painel so abre apos o codigo.
- A tela do codigo nao tem botao de fechar; "Cancelar e sair" encerra a sessao. Para desativar o 2FA e preciso digitar um codigo.
- Se um admin perder o autenticador, remova o fator no painel do Supabase (Authentication > Users > o usuario > MFA).

Testes: `tools/security/mfa-db-test.cjs` (banco) e `tools/security/mfa-ui-test.cjs` (tela). Veja o topo de cada arquivo.

Teste do site publicado (arquivos privados, cabecalhos, API e banco): `node tools/security/site-check.cjs [url]`.

## Seguranca do repositorio

- Nunca coloque chaves em `public/`: tudo ali e publico. A chave publica (`sb_publishable_...`) em
  `public/js/config.js` e a unica permitida e e segura por desenho (acesso controlado por RLS).
- Segredos (`SUPABASE_SERVICE_ROLE_KEY`, `PLAYER_BRIDGE_TOKEN`) existem so nas variaveis do Netlify. O `.gitignore`
  bloqueia `.env`.
- Se o repositorio no GitHub for publico, qualquer pessoa pode ler o codigo e o SQL. Isso e aceitavel porque
  nao ha segredos, mas considere deixa-lo privado.

## Configuracao

1. **Supabase**: aplicar `supabase/migrations/*.sql` em ordem. Projeto atual: `Fr32Survival-V2`.
2. **Netlify** (variaveis de ambiente, ver `.env.example`): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PLAYER_BRIDGE_TOKEN`.
3. **Primeiro administrador**: crie a conta no site e, no SQL Editor do Supabase:
   ```sql
   insert into public.staff_roles (user_id, role)
   select id, 'super_admin' from auth.users where email = 'SEU_EMAIL';
   ```
4. **Auth**: em Authentication > URL Configuration, defina a URL do site; em Providers, mantenha Email.

## Seguranca

- A `service_role` existe so nas variaveis do Netlify, nunca no repositorio.
- Papeis de staff ficam em `staff_roles`, sem policy de escrita para usuarios comuns.
- Acoes do painel sao registradas em `audit_log`.
- A CSP em `_headers` nao permite scripts inline; todo conteudo vindo do banco e inserido com `textContent`.

## Historico

O codigo anterior esta na branch `backup/pre-v2`. O Discord rank monitor e os formularios da staff nao foram portados.

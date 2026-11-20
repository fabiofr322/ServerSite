# Painel administrativo e backend Supabase — FR32SURVIVAL

Data: 2026-11-03. Estado: especificação para revisão, após aprovação do plano inicial. Nenhuma migração aplicada.

## Objetivo

Transformar o painel em uma central de operação clara, responsiva e confiável. Consolidar as regras de negócio, permissões e integrações no Supabase, preservando contas, conteúdo e contratos consumidos pelo site e pelo plugin Minecraft.

## Base da análise e limites

Análise dos arquivos locais: admin/index.html, admin/admin.js, SQLs na raiz, funções Netlify, redirecionamentos e chamadas do site. Esses arquivos não demonstram quais migrações estão instaladas em produção. Não há conector administrativo Supabase nem variáveis administrativas disponíveis na sessão. Antes de gerar migrações definitivas, comparar esta especificação com um inventário autenticado do projeto real.

Achados locais:

- admin/admin.js concentra autenticação e todos os módulos administrativos; separar responsabilidades permite tratar falhas de uma tela sem afetar as demais.
- admin_schema.sql e seed_data.sql contêm remoções de tabelas. São arquivos históricos e não deverão ser reaplicados no banco existente.
- Existem versões diferentes de políticas, funções de cadastro e concessão de cargos. Algumas dependem de e-mails fixos; outras consultam user_permissions.
- O esquema de player_profiles permite atualização do registro pelo dono verificado sem demonstrar restrições por coluna. Confirmar privilégios reais antes de alterar.
- O esquema de candidaturas valida o dono no INSERT, mas deve também validar abertura do formulário, campos aceitos e valores administrativos.
- Há dados de exemplo no SQL de perfis. Identificar registros de demonstração sem remover dados presumidamente falsos.
- Rankings, clãs, verificação e sincronização possuem intermediários Netlify. A mudança de hospedagem dessas operações exige preservar contratos e autenticação.

## Novo painel

Direção visual: fundo grafite, superfícies discretas, tipografia Outfit, roxo e rosa em seleções e ações principais. Dourado apenas nos destaques. Espaçamento consistente, cabeçalho compacto e menu lateral recolhível no celular. Sem animações contínuas nas áreas de trabalho.

Navegação proposta:

| Área | Conteúdo e ações |
| --- | --- |
| Visão geral | Totais disponíveis, candidaturas novas, atalhos de publicação, última sincronização e falhas que precisam de atenção |
| Comunidade | Contas do site, perfis Minecraft e veteranos, com identificação clara de conta vinculada |
| Conteúdo | Notícias, eventos, temporadas e fotos; rascunho, publicação e prévia onde o modelo permitir |
| Loja | Produtos e VIPs, preços, kits, ordem de exibição e publicação |
| Moderação | Comentários, status e contexto da foto |
| Candidaturas | Formulários, respostas, filtros por situação e revisão individual ou em lote |
| Atividade do site | Visitas, páginas e interações do easter egg, com período e estado real da coleta |
| Administração | Cargos, histórico de operações e estado das integrações |

Listas terão busca, paginação no banco, filtro aplicável ao módulo e estados distintos para vazio, carregando, sem permissão e indisponível. Salvar bloqueará envios duplicados, preservará o formulário quando houver falha e só confirmará sucesso após resposta do backend. Exclusões mostrarão o item afetado e suas dependências.

As telas serão organizadas por módulos, com uma camada compartilhada de sessão, acesso a dados, navegação e mensagens. A primeira versão mantém o site estático e não exige introduzir um framework para funcionar.

## Identidade e permissões

Manter Auth como identidade de login. Manter profiles como perfil da conta do site e player_profiles como identidade Minecraft; não fundir as tabelas automaticamente. O vínculo entre elas depende da verificação feita pelo servidor.

Preservar inicialmente os papéis existentes: usuário, admin e super_admin. Admin gerencia conteúdo e moderação; Super Admin gerencia também cargos, métricas privadas e integrações. Controle de acesso será validado no banco ou função, além da interface.

Consolidar concessão de cargos em uma operação transacional. Remover os caminhos alternativos do navegador que tentam escrever diretamente nas permissões quando a RPC falha. Usar o identificador da conta e papel vigente como autoridade. Proteger a existência de pelo menos um Super Admin e impedir autoelevação. Não remover a proteção antiga antes de verificar e preservar os responsáveis existentes.

Restringir leitura de e-mails e dados administrativos. Perfis públicos não deverão expor códigos de verificação, detalhes de autenticação ou respostas de candidatos. Revisar todas as políticas instaladas: criar uma política restritiva não anula automaticamente políticas permissivas antigas.

## Organização do banco

| Domínio | Tabelas existentes | Trabalho previsto |
| --- | --- | --- |
| Contas | profiles, user_permissions | Regras de acesso consistentes; cargos alterados por operação controlada |
| Minecraft | player_profiles, player_stats, player_activity, player_verifications | Separar campos editáveis pelo jogador de dados vindos do servidor; vínculo atômico; expiração e limites de tentativa |
| Galeria | seasons, season_photos, veterans | Integridade dos vínculos; ordem de exibição; exclusão com tratamento de arquivos |
| Interações | likes, comments | Regras de autoria, moderação, paginação e limites de abuso |
| Publicações | site_announcements | Validação de datas e estado de publicação |
| Loja | site_products | Validação dos campos e compatibilidade dos kits; catálogo sem inventar processamento financeiro |
| Candidaturas | staff_forms, staff_form_responses | Validar período, campos exigidos e impedir envio de status ou nota administrativa pelo candidato |
| Operação | site_monitor_snapshots, site_analytics_events | Dados privados, agregações e política de retenção |

Adicionar histórico administrativo com ator, ação, entidade, identificador e momento. Registrar metadados mínimos e campos alterados; não copiar tokens, respostas completas, e-mails ou dados sensíveis para logs indiscriminadamente. Registros de auditoria serão produzidos no servidor, não aceitos livremente do navegador.

Índices e paginação seguirão as consultas reais. Evitar buscar todos os jogadores ou todas as respostas para filtrar no navegador. Unicidade, relações e restrições novas exigirão diagnóstico prévio dos registros existentes; conflitos serão reportados, nunca resolvidos por exclusão automática.

## Backend concentrado no Supabase

Fluxo: painel/site → Auth + consultas protegidas por RLS; operações sensíveis → RPCs transacionais ou Edge Functions → banco e integrações externas. Arquivos → Storage com políticas por finalidade.

| Operação atual | Destino proposto | Contrato preservado |
| --- | --- | --- |
| player-search / player-profile | Consulta paginada ou função Supabase | Busca por nick e formato de perfil consumido pelo site |
| player-verification-start | Edge Function autenticada + RPC | Conta autenticada, validade e limites de emissão |
| player-verification-confirm | Edge Function autenticada pelo plugin + RPC | Consumo único e vínculo atômico |
| player-sync | Edge Function autenticada pelo plugin + RPC | Payload atual, validação e atualização coerente de perfil/estatísticas |
| ranks / clans | Edge Functions como ponte com o servidor | Resposta esperada pelo site e token guardado como segredo |
| analytics-events / analytics-summary | Edge Functions + agregação SQL | Coleta anônima limitada e resumo reservado ao Super Admin |
| discord-rank-monitor | Função/agendamento Supabase | Evitar duplicação de publicação e preservar o estado de monitoramento |

Não disparar mensagens no Discord durante validação. Validar webhooks com respostas simuladas. A troca de agendamento deve desativar o anterior antes de ativar o novo.

As URLs antigas permanecem durante a transição, com adaptação explícita quando necessário. O frontend e o plugin só passam a usar o destino novo depois de sua implantação e verificação. Chaves de serviço e tokens de ponte nunca serão incluídos no código público. Requisições do navegador e do plugin têm mecanismos de autenticação distintos; CORS não substitui autenticação.

## Execução e implantação

1. Obter inventário real somente leitura, versões de funções, políticas, privilégios e buckets. Confirmar como o plugin envia dados e quais tarefas estão agendadas.
2. Preparar backup verificável do banco e inventário/cópia dos objetos de Storage; confirmar método de restauração disponível no projeto.
3. Criar migrações versionadas com pré-condições e uma base documentada do esquema existente. Separar dados de exemplo de qualquer migração de produção.
4. Implementar estrutura visual e navegação do painel; integrar gradualmente os módulos existentes com estados de erro e paginação.
5. Implementar funções e regras do banco em ambiente separado, exercitando usuário comum, Admin, Super Admin e integração do servidor.
6. Preparar migração do backend para Supabase por endpoint, com compatibilidade de payload e retorno.
7. Publicar a versão compatível e aplicar migrações incrementais. Conferir dados e funções após cada etapa. Remover caminhos antigos apenas após a transição validada.

Reversão: retornar o frontend e os destinos de API à versão anterior compatível. Não usar rollback que apague tabelas ou dados recém-criados. Mudanças de política precisam de cópia das definições anteriores e plano específico; restauração integral é último recurso, pois pode perder gravações feitas após o backup.

## Critérios de aceite

- Painel utilizável em celular e desktop, com teclado e estados claros de erro.
- Nenhum módulo existente perdido; contas, fotos, produtos e candidaturas preservados.
- Usuário comum não consulta dados administrativos nem modifica cargos, estatísticas ou status de revisão.
- Admin não consegue alterar cargos ou acessar métricas reservadas ao Super Admin.
- Verificação não pode ser usada duas vezes nem criar vínculos concorrentes inconsistentes.
- Falha de sincronização não apresenta sucesso falso nem deixa atualização parcial de dados que deveriam ser atômicos.
- Consultas grandes paginadas e índices justificados por consultas observadas.
- Visitas e dados de jogadores identificados como métricas diferentes; falha de coleta não aparece como zero.
- Migrações executadas em cópia de validação antes de produção; plano de reversão documentado.

## Pendência externa

É necessário acesso administrativo autenticado ao projeto Supabase ou exportação do esquema atual com políticas, funções, privilégios e gatilhos. Não enviar senhas ou service-role keys pelo chat. Enquanto esse acesso não estiver disponível, os achados sobre o banco permanecem limitados aos arquivos locais.

# Ativar as métricas privadas

O segredo e o novo visual funcionam imediatamente. Para registrar acessos reais após a publicação:

1. Execute `site_analytics.sql` no editor SQL do projeto Supabase existente.
2. Nas variáveis de ambiente do Netlify, configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` do mesmo projeto. Se já estiverem configuradas para as funções atuais, reutilize-as. A chave de serviço fica apenas no servidor; nunca no HTML ou JavaScript público.
3. Publique as alterações no Netlify. Entre no painel com o cargo `super_admin` e abra **Atividade do site**.
4. Visite o site e explore uma seção. O painel deve registrar a sessão e as visualizações. Se aparecer “Coleta ainda indisponível”, confira as variáveis e a execução do SQL.

Não foram alterados dados de jogadores. São registrados IDs aleatórios de sessão e evento, categoria do clique, seção e número do cristal. Não são enviados IPs, nomes, e-mails, URLs completas, parâmetros de perfil ou códigos de formulário. A sessão dura até 30 minutos de inatividade e usa o armazenamento da aba; visitas não são pessoas únicas. Bloqueadores, Não Rastrear e GPC podem impedir a coleta. Métricas anônimas são indicativas e não servem para auditoria ou contagem de jogadores online.

Somente o endpoint autenticado de resumo autoriza um Super Admin. A tabela e as funções SQL negam acesso a visitantes e usuários comuns. Os eventos públicos validam origem e campos, eliminam duplicatas por evento e limitam rajadas por sessão a 60 eventos por minuto. Identificadores novos podem contornar esse limite; para tráfego abusivo, aplique também limites de requisição na hospedagem.

O histórico começa após a ativação. Para excluir dados antigos, execute no SQL editor:

```sql
delete from public.site_analytics_events where created_at < now() - interval '90 days';
```

Essa limpeza é manual. O painel consulta 7 ou 30 dias, no horário de Fortaleza. O desafio salva a conquista apenas no navegador atual e não concede benefícios no servidor.

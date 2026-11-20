const assert = require('node:assert/strict');
(async () => {
 const events = require('../netlify/functions/analytics-events.js').handler;
 const summary = require('../netlify/functions/analytics-summary.js').handler;
 const headers = { origin: 'https://example.com', host: 'example.com' };
 assert.equal((await events({ httpMethod: 'GET', headers })).statusCode, 405);
 assert.equal((await events({ httpMethod: 'POST', headers, body: '{broken' })).statusCode, 400);
 assert.equal((await events({ httpMethod: 'POST', headers, body: JSON.stringify({ event_type: 'visit', session_id: 'not-a-uuid' }) })).statusCode, 400);
 assert.equal((await summary({ httpMethod: 'GET', headers })).statusCode, 401);
 process.env.SUPABASE_URL = 'https://test.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'server-only-key';
 const original = global.fetch; const requests = []; let role = 'admin';
 global.fetch = async (url, options) => {
  requests.push({ url, options });
  if (url.endsWith('/auth/v1/user')) return new Response(JSON.stringify({ id: 'owner-id' }), { status: 200 });
  if (url.includes('/user_permissions')) return new Response(JSON.stringify([{ role }]), { status: 200 });
  if (url.includes('rpc/site_analytics_summary')) return new Response(JSON.stringify({ visits: 5, page_views: 9, copy_ip: 2, easter_started: 1, crystals: 3, easter_completed: 1, daily: [], pages: [] }), { status: 200 });
  return new Response('', { status: 201 });
 };
 try {
  assert.equal((await summary({ httpMethod: 'GET', headers: { ...headers, authorization: 'Bearer valid-token' } })).statusCode, 403);
  assert.ok(!requests.some(item => item.url.includes('analytics_summary')));
  role = 'super_admin';
  const authorized = await summary({ httpMethod: 'GET', headers: { ...headers, authorization: 'Bearer valid-token' }, queryStringParameters: { days: '7' } });
  assert.equal(authorized.statusCode, 200);
  assert.equal(JSON.parse(authorized.body).visits, 5);
  assert.equal(requests.at(-1).options.body, '{"p_days":7}');
  const body = { event_id: 'dc15d403-a34e-4487-88d4-a43d048b3da0', session_id: 'fe78f973-a24d-4fa3-a987-c1798d646872', event_type: 'page_view', section_id: 'perfil-jogador?player=PrivateNick' };
  assert.equal((await events({ httpMethod: 'POST', headers, body: JSON.stringify(body) })).statusCode, 400);
  body.section_id = 'home';
  assert.equal((await events({ httpMethod: 'POST', headers: { ...headers, origin: 'https://evil.example' }, body: JSON.stringify(body) })).statusCode, 403);
  assert.equal((await events({ httpMethod: 'POST', headers, body: JSON.stringify(body) })).statusCode, 204);
  assert.ok(!requests.at(-1).options.body.includes('PrivateNick'));
 } finally { global.fetch = original; }
 console.log('Métricas: validação e acesso privado passaram.');
})().catch(error => { console.error(error); process.exitCode = 1; });

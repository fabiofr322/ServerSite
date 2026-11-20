const { response, config, database } = require('../lib/analytics.cjs');
exports.handler = async event => {
 if (event.httpMethod !== 'GET') return response(405, { error: 'Method not allowed.' });
 const token = event.headers?.authorization || event.headers?.Authorization;
 if (!/^Bearer \S+$/.test(token || '')) return response(401, { error: 'Authentication required.' });
 const { url, key } = config();
 if (!url || !key) return response(503, { error: 'Analytics not configured.' });
 try {
  const auth = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: token }, signal: AbortSignal.timeout(8000) });
  if (!auth.ok) return response(401, { error: 'Invalid session.' });
  const user = await auth.json();
  if (!user.id) return response(401, { error: 'Invalid session.' });
  const permission = await database(`user_permissions?select=role&user_id=eq.${encodeURIComponent(user.id)}&limit=1`);
  if (!permission.ok || (await permission.json())[0]?.role !== 'super_admin') return response(403, { error: 'Owner access required.' });
  const days = event.queryStringParameters?.days === '7' ? 7 : 30;
  const result = await database('rpc/site_analytics_summary', { method: 'POST', body: JSON.stringify({ p_days: days }) });
  return result.ok ? response(200, await result.json()) : response(503, { error: 'Analytics unavailable.' });
 } catch { return response(503, { error: 'Analytics unavailable.' }); }
};

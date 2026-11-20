const { UUID, types, sections, response, config, database } = require('../lib/analytics.cjs');
exports.handler = async event => {
 if (event.httpMethod !== 'POST') return response(405, { error: 'Method not allowed.' });
 const headers = Object.fromEntries(Object.entries(event.headers || {}).map(([key, value]) => [key.toLowerCase(), value]));
 try {
  if (!headers.origin || new URL(headers.origin).host !== headers.host) return response(403, { error: 'Origin not allowed.' });
 } catch { return response(403, { error: 'Origin not allowed.' }); }
 if (!event.body || event.body.length > 1024 || event.isBase64Encoded) return response(400, { error: 'Invalid event.' });
 let input;
 try { input = JSON.parse(event.body); } catch { return response(400, { error: 'Invalid event.' }); }
 if (!input || !UUID.test(input.event_id) || !UUID.test(input.session_id) || !types.has(input.event_type) || (input.section_id !== undefined && !sections.has(input.section_id)) || (input.crystal_id !== undefined && ![1, 2, 3].includes(input.crystal_id))) return response(400, { error: 'Invalid event.' });
 if (input.event_type === 'crystal_found' && input.crystal_id === undefined) return response(400, { error: 'Crystal required.' });
 if (!config().url || !config().key) return response(503, { error: 'Analytics not configured.' });
 try {
  const result = await database('rpc/record_site_event', { method: 'POST', body: JSON.stringify({ p_event_id: input.event_id, p_session_id: input.session_id, p_event_type: input.event_type, p_section_id: input.section_id || null, p_crystal_id: input.event_type === 'crystal_found' ? input.crystal_id : null }) });
  return result.ok ? response(204) : response(503, { error: 'Analytics unavailable.' });
 } catch { return response(503, { error: 'Analytics unavailable.' }); }
};

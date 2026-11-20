const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const types = new Set(['visit', 'page_view', 'copy_ip', 'easter_started', 'crystal_found', 'easter_completed']);
const sections = new Set(['home', 'comunidade', 'como-entrar', 'regras', 'eventos', 'estatisticas', 'home-galeria', 'rankings-jogadores', 'rankings-clans', 'mural', 'galeria', 'perfil-jogador', 'formulario', 'loja']);
function response(statusCode, body) { return { statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: body ? JSON.stringify(body) : '' }; }
function config() { return { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY }; }
async function database(path, options = {}) {
 const { url, key } = config();
 return fetch(`${url}/rest/v1/${path}`, { ...options, signal: AbortSignal.timeout(8000), headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...options.headers } });
}
module.exports = { UUID, types, sections, response, config, database };

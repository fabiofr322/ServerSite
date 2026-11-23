// Minimal PostgREST / GoTrue client using the service role. Server-side only.
function config() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY nao configurados.');
    return { url, key };
}

function headers(extra = {}) {
    const { key } = config();
    return { apikey: key, authorization: `Bearer ${key}`, accept: 'application/json', 'content-type': 'application/json', ...extra };
}

async function rest(method, table, { query = {}, body, prefer } = {}) {
    const { url } = config();
    const qs = new URLSearchParams(query).toString();
    const response = await fetch(`${url}/rest/v1/${table}${qs ? `?${qs}` : ''}`, {
        method,
        headers: headers(prefer ? { Prefer: prefer } : {}),
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) throw new Error((data && data.message) || `Falha em ${method} ${table}.`);
    return data;
}

const select = (table, query) => rest('GET', table, { query });
const selectOne = async (table, query) => (await select(table, { ...query, limit: '1' }))[0] || null;
const insert = (table, body, prefer = 'return=representation') => rest('POST', table, { body, prefer });
const patch = (table, query, body, prefer = 'return=representation') => rest('PATCH', table, { query, body, prefer });
const upsert = (table, body, onConflict) => rest('POST', table, {
    query: { on_conflict: onConflict }, body, prefer: 'resolution=merge-duplicates,return=representation'
});

// Resolves the user behind a site session token.
async function getUser(accessToken) {
    const { url } = config();
    const response = await fetch(`${url}/auth/v1/user`, {
        headers: { apikey: config().key, authorization: `Bearer ${accessToken}` }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.id) return null;
    return data;
}

module.exports = { select, selectOne, insert, patch, upsert, getUser };

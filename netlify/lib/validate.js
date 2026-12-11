const USERNAME_RE = /^[A-Za-z0-9_.]{3,17}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Accepts dashed or undashed Minecraft UUIDs and returns the dashed lowercase form.
function normalizeUuid(value) {
    const raw = String(value || '').trim().toLowerCase();
    const dashed = /^[0-9a-f]{32}$/.test(raw)
        ? raw.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
        : raw;
    return UUID_RE.test(dashed) ? dashed : null;
}

function int(value, max = Number.MAX_SAFE_INTEGER) {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
}

function num(value, max = 1e12) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
}

function text(value, max = 80) {
    const s = String(value ?? '').trim();
    return s ? s.slice(0, max) : null;
}

function isoOrNull(value) {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// Uma conta do site pode ter varios jogadores (Java + Bedrock), mas cada jogador (UUID) pertence a uma so conta.
// @returns mensagem de erro (pt-BR) ou null se `userId` pode reivindicar `player`.
function claimError(player, userId) {
    if (player && player.verified_user_id && player.verified_user_id !== userId) {
        return 'Este perfil ja foi verificado por outra conta.';
    }
    return null;
}

module.exports = { claimError, USERNAME_RE, UUID_RE, normalizeUuid, int, num, text, isoOrNull };

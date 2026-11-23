const crypto = require('crypto');
const { json, parseBody } = require('../lib/http');
const db = require('../lib/supabase');
const { UUID_RE } = require('../lib/validate');

const CODE_TTL_MINUTES = 10;
const COOLDOWN_SECONDS = 60;

// POST /api/player-verification/start  (logged-in site user -> code to type in-game)
exports.handler = async function handler(event) {
    if (event.httpMethod !== 'POST') return json(405, { error: 'Metodo nao permitido.' });

    const token = String(event.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return json(401, { error: 'Login necessario.' });

    const body = parseBody(event);
    const playerId = String(body?.player_id || '');
    if (!UUID_RE.test(playerId)) return json(400, { error: 'player_id invalido.' });

    try {
        const user = await db.getUser(token);
        if (!user) return json(401, { error: 'Sessao invalida.' });
        // Accounts with 2FA must present an aal2 session (password-only sessions are refused).
        const hasMfa = (user.factors || []).some((f) => f.status === 'verified');
        if (hasMfa && jwtClaim(token, 'aal') !== 'aal2') {
            return json(403, { error: 'Confirme o codigo do 2FA para continuar.' });
        }

        const player = await db.selectOne('players', { select: 'id,username,verified_user_id', id: `eq.${playerId}` });
        if (!player) return json(404, { error: 'Jogador nao encontrado.' });
        if (player.verified_user_id && player.verified_user_id !== user.id) {
            return json(409, { error: 'Este perfil ja foi verificado por outra conta.' });
        }

        const already = await db.selectOne('players', { select: 'id', verified_user_id: `eq.${user.id}` });
        if (already && already.id !== player.id) {
            return json(409, { error: 'Sua conta ja esta vinculada a outro jogador.' });
        }

        const last = await db.selectOne('player_verifications', {
            select: 'created_at', user_id: `eq.${user.id}`, order: 'created_at.desc'
        });
        const wait = last ? Math.ceil((new Date(last.created_at).getTime() + COOLDOWN_SECONDS * 1000 - Date.now()) / 1000) : 0;
        if (wait > 0) {
            return json(429, { error: 'Aguarde para pedir outro codigo.', retry_after_seconds: wait }, { 'retry-after': String(wait) });
        }

        await db.patch('player_verifications', { user_id: `eq.${user.id}`, used_at: 'is.null' },
            { used_at: new Date().toISOString() }, 'return=minimal');

        const code = generateCode();
        const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000).toISOString();
        await db.insert('player_verifications', {
            player_id: player.id, user_id: user.id, code_hash: hashCode(code), expires_at: expiresAt
        }, 'return=minimal');

        return json(200, {
            code,
            command: `/verificar ${code}`,
            expires_at: expiresAt,
            expires_in_seconds: CODE_TTL_MINUTES * 60,
            username: player.username
        });
    } catch (error) {
        console.error('verification-start', error.message);
        return json(500, { error: 'Falha ao iniciar verificacao.' });
    }
};

// Reads a claim from the (already validated by Supabase) access token. No signature check is needed here:
// getUser() has just proven the token is genuine, we only read a field from it.
function jwtClaim(token, name) {
    try {
        return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))[name];
    } catch {
        return undefined;
    }
}

function generateCode() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = crypto.randomBytes(12);
    let raw = '';
    for (let i = 0; i < 12; i++) raw += alphabet[bytes[i] % alphabet.length];
    return `FR32-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function hashCode(code) {
    return crypto.createHash('sha256').update(String(code).trim().toUpperCase()).digest('hex');
}

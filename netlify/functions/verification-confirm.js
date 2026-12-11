const crypto = require('crypto');
const { json, parseBody, checkBridgeToken } = require('../lib/http');
const db = require('../lib/supabase');
const v = require('../lib/validate');

const MAX_ATTEMPTS = 5;

// POST /api/player-verification/confirm  (plugin -> site, when the player runs /verificar <code>)
// OBSOLETO: o fluxo oficial agora e /vincular no jogo + RPC redeem_link_code (ver docs/PLUGIN_API.md). Mantido por compatibilidade.
exports.handler = async function handler(event) {
    if (event.httpMethod !== 'POST') return json(405, { error: 'Metodo nao permitido.' });

    const auth = checkBridgeToken(event);
    if (!auth.ok) return auth.response;

    const body = parseBody(event);
    const uuid = v.normalizeUuid(body?.uuid);
    const code = String(body?.code || '').trim().toUpperCase();
    if (!uuid) return json(400, { error: 'uuid invalido.' });
    if (!/^FR32-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return json(400, { error: 'Codigo invalido.' });

    try {
        const player = await db.selectOne('players', { select: 'id,username,verified_user_id', minecraft_uuid: `eq.${uuid}` });
        if (!player) return json(404, { error: 'Jogador ainda nao sincronizado. Tente novamente em instantes.' });

        const pending = await db.select('player_verifications', {
            select: 'id,user_id,code_hash,attempts,expires_at',
            player_id: `eq.${player.id}`,
            used_at: 'is.null',
            expires_at: `gt.${new Date().toISOString()}`,
            order: 'created_at.desc',
            limit: '5'
        });
        if (!pending.length) return json(400, { error: 'Nenhum codigo ativo para este jogador.' });

        const hash = crypto.createHash('sha256').update(code).digest('hex');
        const match = pending.find((row) => row.attempts < MAX_ATTEMPTS && row.code_hash === hash);

        if (!match) {
            await Promise.all(pending.map((row) =>
                db.patch('player_verifications', { id: `eq.${row.id}` }, { attempts: Math.min(row.attempts + 1, 10) }, 'return=minimal')));
            return json(400, { error: 'Codigo incorreto ou bloqueado.' });
        }

        // Cada jogador (UUID) pertence a uma so conta; varios jogadores por conta sao permitidos.
        const taken = v.claimError(player, match.user_id);
        if (taken) return json(409, { error: taken });

        // Claim atomically: only one request can flip used_at from null.
        const claimed = await db.patch('player_verifications',
            { id: `eq.${match.id}`, used_at: 'is.null' }, { used_at: new Date().toISOString() });
        if (!claimed.length) return json(409, { error: 'Codigo ja utilizado.' });

        await db.patch('players', { id: `eq.${player.id}` },
            { verified_user_id: match.user_id, verified_at: new Date().toISOString() }, 'return=minimal');

        return json(200, { ok: true, username: player.username });
    } catch (error) {
        console.error('verification-confirm', error.message);
        return json(500, { error: 'Falha ao confirmar verificacao.' });
    }
};

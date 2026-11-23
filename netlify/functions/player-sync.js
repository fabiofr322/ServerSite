const { json, parseBody, checkBridgeToken } = require('../lib/http');
const db = require('../lib/supabase');
const v = require('../lib/validate');

// POST /api/player-sync  (plugin -> site). Contract documented in docs/PLUGIN_API.md.
exports.handler = async function handler(event) {
    if (event.httpMethod !== 'POST') return json(405, { error: 'Metodo nao permitido.' });

    const auth = checkBridgeToken(event);
    if (!auth.ok) return auth.response;

    const body = parseBody(event);
    if (!body) return json(400, { error: 'Corpo invalido.' });

    const player = body.player || {};
    const stats = body.stats || {};
    const uuid = v.normalizeUuid(player.uuid);
    const username = String(player.username || '').trim();
    const eventType = ['login', 'logout'].includes(body.event) ? body.event : null;

    if (!uuid) return json(400, { error: 'player.uuid invalido.' });
    if (!v.USERNAME_RE.test(username)) return json(400, { error: 'player.username invalido.' });

    try {
        // A name can move between accounts; free it from any other UUID first.
        const clash = await db.selectOne('players', {
            select: 'id,minecraft_uuid',
            username: `ilike.${username}`
        });
        if (clash && clash.minecraft_uuid !== uuid) {
            await db.patch('players', { id: `eq.${clash.id}` }, { username: `old_${clash.id.slice(0, 8)}` }, 'return=minimal');
        }

        const now = new Date().toISOString();
        const row = {
            minecraft_uuid: uuid,
            username,
            first_join_at: v.isoOrNull(player.first_join_at),
            last_login_at: v.isoOrNull(player.last_login_at) || (eventType === 'login' ? now : null),
            playtime_seconds: v.int(player.playtime_seconds),
            is_online: eventType === 'logout' ? false : Boolean(player.is_online)
        };
        // Do not overwrite known values with nulls.
        Object.keys(row).forEach((k) => row[k] === null && delete row[k]);

        const [saved] = await db.upsert('players', row, 'minecraft_uuid');

        await db.upsert('player_stats', {
            player_id: saved.id,
            kills: v.int(stats.kills),
            deaths: v.int(stats.deaths),
            mobs_killed: v.int(stats.mobs_killed),
            blocks_broken: v.int(stats.blocks_broken),
            blocks_placed: v.int(stats.blocks_placed),
            distance_walked: v.num(stats.distance_walked),
            homes: v.int(stats.homes, 10000),
            claims: v.int(stats.claims, 10000),
            achievements: v.int(stats.achievements, 10000),
            events_won: v.int(stats.events_won, 10000),
            rank: v.text(stats.rank),
            clan: v.text(stats.clan),
            clan_role: v.text(stats.clan_role),
            extra: stats.extra && typeof stats.extra === 'object' && !Array.isArray(stats.extra) ? stats.extra : {}
        }, 'player_id');

        if (eventType) {
            await db.insert('player_activity', {
                player_id: saved.id,
                type: eventType,
                title: eventType === 'login' ? 'Entrou no servidor' : 'Saiu do servidor',
                description: `${username} ${eventType === 'login' ? 'entrou no' : 'saiu do'} FR32SURVIVAL.`
            }, 'return=minimal');
        }

        return json(200, { ok: true, player_id: saved.id });
    } catch (error) {
        console.error('player-sync', error.message);
        return json(500, { error: 'Falha ao sincronizar jogador.' });
    }
};

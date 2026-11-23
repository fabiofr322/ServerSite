const crypto = require('crypto');

function json(statusCode, body, extraHeaders = {}) {
    return {
        statusCode,
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extraHeaders },
        body: JSON.stringify(body)
    };
}

function parseBody(event) {
    try {
        const parsed = JSON.parse(event.body || '{}');
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
}

function safeEqual(a, b) {
    const left = Buffer.from(String(a));
    const right = Buffer.from(String(b));
    return left.length === right.length && crypto.timingSafeEqual(left, right);
}

// The Minecraft plugin authenticates with a shared secret in X-Bridge-Token.
function checkBridgeToken(event) {
    const expected = process.env.PLAYER_BRIDGE_TOKEN;
    if (!expected) return { ok: false, response: json(500, { error: 'PLAYER_BRIDGE_TOKEN nao configurado.' }) };
    const given = event.headers['x-bridge-token'] || '';
    if (!given || !safeEqual(given, expected)) {
        return { ok: false, response: json(401, { error: 'Token invalido.' }) };
    }
    return { ok: true };
}

module.exports = { json, parseBody, safeEqual, checkBridgeToken };

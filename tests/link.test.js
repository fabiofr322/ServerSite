const test = require('node:test');
const assert = require('node:assert/strict');

let L;
test.before(async () => { L = await import('../public/js/link.js'); });

test('normalizeCode', () => {
    assert.equal(L.normalizeCode(' abc-234 '), 'ABC234');
    assert.equal(L.normalizeCode(null), '');
});

test('formato do codigo: 6 sem 0/O/1/I/L', () => {
    assert.ok(L.CODE_RE.test('K7M2QX'));
    for (const bad of ['K7M2Q', 'K7M2QXX', 'K7M2Q0', 'K7M2QO', 'K7M2Q1', 'K7M2QI', 'K7M2QL', '']) assert.ok(!L.CODE_RE.test(bad), bad);
});

test('interpretRedeem: sucesso, erros do banco e bloqueio', () => {
    const uuid = '00000000-0000-0000-0009-000000000001';
    assert.deepEqual(L.interpretRedeem({ data: { ok: true, minecraft_uuid: uuid } }), { kind: 'ok', message: 'Jogador vinculado à sua conta!', uuid });
    assert.equal(L.interpretRedeem({ data: { ok: false, error: 'muitas tentativas, aguarde alguns minutos' } }).kind, 'blocked');
    assert.match(L.interpretRedeem({ data: { ok: false, error: 'codigo invalido ou expirado' } }).message, /incorreto ou expirado/);
    assert.match(L.interpretRedeem({ data: { ok: false, error: 'este jogador ja esta vinculado a outra conta' } }).message, /outra conta/);
    assert.match(L.interpretRedeem({ error: { message: 'confirme o 2FA' } }).message, /2FA/);
    assert.match(L.interpretRedeem({ error: { message: 'login necessario' } }).message, /Entre na sua conta/);
    assert.match(L.interpretRedeem({ error: { message: 'boom' } }).message, /Não foi possível/);
    assert.equal(L.interpretRedeem({ data: null }).kind, 'error');
    assert.equal(L.interpretRedeem().kind, 'error');
});

test('redeemCode: valida antes de chamar a RPC e normaliza', async () => {
    const calls = [];
    const sb = { rpc: async (n, a) => { calls.push([n, a]); return { data: { ok: true, minecraft_uuid: 'u' } }; } };
    assert.equal((await L.redeemCode(sb, 'xx')).kind, 'error');
    assert.equal(calls.length, 0, 'codigo invalido nao gasta tentativa no servidor');
    const r = await L.redeemCode(sb, ' k7m-2qx ');
    assert.equal(r.kind, 'ok');
    assert.deepEqual(calls[0], ['redeem_link_code', { p_code: 'K7M2QX' }]);
});

test('redeemCode: falha de rede vira mensagem amigavel', async () => {
    const r = await L.redeemCode({ rpc: async () => { throw new Error('network'); } }, 'K7M2QX');
    assert.equal(r.kind, 'error');
    assert.match(r.message, /conexão/);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const v = require('../netlify/lib/validate');
const { safeEqual } = require('../netlify/lib/http');

test('normalizeUuid accepts dashed and undashed forms', () => {
    const dashed = '069a79f4-44e9-4726-a5be-fca90e38aaf5';
    assert.equal(v.normalizeUuid(dashed), dashed);
    assert.equal(v.normalizeUuid(dashed.replace(/-/g, '').toUpperCase()), dashed);
    assert.equal(v.normalizeUuid('nope'), null);
    assert.equal(v.normalizeUuid(''), null);
});

test('USERNAME_RE follows Minecraft rules', () => {
    assert.ok(v.USERNAME_RE.test('fabiofr32'));
    assert.ok(v.USERNAME_RE.test('.Bedrock_user'));
    assert.ok(!v.USERNAME_RE.test('ab'));
    assert.ok(!v.USERNAME_RE.test('has space'));
    assert.ok(!v.USERNAME_RE.test("x';drop"));
});

test('numeric helpers clamp garbage', () => {
    assert.equal(v.int('abc'), 0);
    assert.equal(v.int(-5), 0);
    assert.equal(v.int(12.6), 13);
    assert.equal(v.int(99999, 100), 100);
    assert.equal(v.num(Infinity), 0);
});

test('text trims, caps and nulls empties', () => {
    assert.equal(v.text('  '), null);
    assert.equal(v.text(' Dono '), 'Dono');
    assert.equal(v.text('x'.repeat(200)).length, 80);
});

test('safeEqual compares secrets without throwing on length mismatch', () => {
    assert.equal(safeEqual('abc', 'abc'), true);
    assert.equal(safeEqual('abc', 'abcd'), false);
});

test('claimError: varios jogadores por conta, cada jogador em uma so conta', () => {
    assert.equal(v.claimError({ verified_user_id: null }, 'u1'), null);
    assert.equal(v.claimError({ verified_user_id: 'u1' }, 'u1'), null, 'mesma conta pode reconfirmar');
    assert.match(v.claimError({ verified_user_id: 'u2' }, 'u1'), /outra conta/);
    assert.equal(v.claimError(null, 'u1'), null);
});

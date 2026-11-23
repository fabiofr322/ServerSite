# API para o plugin Minecraft

Todas as chamadas do plugin usam HTTPS e o cabecalho `X-Bridge-Token` com o valor da variavel
`PLAYER_BRIDGE_TOKEN` configurada no Netlify. Nunca coloque o token no repositorio.

Base: `https://SEU-DOMINIO/api`

## POST /api/player-sync

Enviar quando o jogador entra, sai e periodicamente (sugestao: a cada 5 minutos para jogadores online).

```json
{
  "event": "login",
  "player": {
    "uuid": "069a79f4-44e9-4726-a5be-fca90e38aaf5",
    "username": "fabiofr32",
    "first_join_at": "2025-08-11T20:00:00Z",
    "last_login_at": "2026-11-20T21:00:00Z",
    "playtime_seconds": 720000,
    "is_online": true
  },
  "stats": {
    "kills": 54, "deaths": 12, "mobs_killed": 640,
    "blocks_broken": 12500, "blocks_placed": 9800, "distance_walked": 340.5,
    "homes": 8, "claims": 6, "achievements": 22, "events_won": 3,
    "rank": "Dono", "clan": "FR32", "clan_role": "Fundador",
    "extra": {}
  }
}
```

- `event` e opcional: `login` ou `logout` (registra atividade; `logout` forca `is_online=false`).
- `player.uuid` e `player.username` sao obrigatorios. Username: 3 a 17 caracteres `A-Za-z0-9_.`.
- Campos de `stats` ausentes viram `0`/`null`. Envie sempre o conjunto completo.
- Resposta `200`: `{ "ok": true, "player_id": "..." }`. Erros: `400` payload invalido, `401` token invalido.
- Se um nome passar a outro UUID, o registro antigo e renomeado automaticamente.

## POST /api/player-verification/confirm

Chamar quando o jogador executa `/verificar <codigo>` no jogo. O codigo e gerado no site (conta logada) e vale 10 minutos.

```json
{ "uuid": "069a79f4-44e9-4726-a5be-fca90e38aaf5", "code": "FR32-ABCD-EFGH-JKLM" }
```

- Resposta `200`: `{ "ok": true, "username": "fabiofr32" }`.
- `400` codigo incorreto/expirado (5 tentativas erradas bloqueiam o codigo), `404` jogador ainda nao sincronizado
  (envie um `player-sync` antes), `409` codigo ja usado.
- Mostre ao jogador a mensagem de `error` quando houver falha.

## Ranking

O site calcula os rankings a partir de `player_stats` e `players.playtime_seconds`. Nao ha endpoint separado:
basta manter o `player-sync` atualizado.

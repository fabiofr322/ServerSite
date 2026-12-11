// Vinculo de jogador (Java/Bedrock) por codigo gerado no jogo com /vincular. Logica pura, sem DOM (testavel).
// O resgate roda no banco: RPC redeem_link_code(p_code) -> {ok, error?, minecraft_uuid?} (limite de 5 tentativas / 10 min).

export const CODE_RE = /^[2-9A-HJKMNP-Z]{6}$/;

/** Maiusculas, sem espacos/hifens ("abc 234" -> "ABC234"). */
export function normalizeCode(value) {
  return String(value ?? '').toUpperCase().replace(/[\s-]/g, '');
}

/**
 * Traduz a resposta do Supabase em algo para a tela.
 * @returns {{kind:'ok'|'error'|'blocked', message:string, uuid?:string}}
 */
export function interpretRedeem({ data, error } = {}) {
  if (error) {
    const msg = String(error.message || '');
    if (/2fa/i.test(msg)) return { kind: 'error', message: 'Confirme o código do 2FA para continuar e tente de novo.' };
    if (/login/i.test(msg) || /jwt|not authenticated/i.test(msg)) return { kind: 'error', message: 'Entre na sua conta para vincular um jogador.' };
    if (/permission denied/i.test(msg)) return { kind: 'error', message: 'Você precisa estar logado para vincular um jogador.' };
    return { kind: 'error', message: 'Não foi possível vincular agora. Tente de novo em instantes.' };
  }
  if (data && data.ok === true && data.minecraft_uuid) return { kind: 'ok', message: 'Jogador vinculado à sua conta!', uuid: String(data.minecraft_uuid) };
  const e = String((data && data.error) || '');
  if (/tentativas/i.test(e)) return { kind: 'blocked', message: 'Muitas tentativas erradas. Aguarde alguns minutos e gere um código novo no jogo com /vincular.' };
  if (/outra conta/i.test(e)) return { kind: 'error', message: 'Este jogador já está vinculado a outra conta.' };
  if (/invalido|expirado/i.test(e)) return { kind: 'error', message: 'Código incorreto ou expirado. Gere um novo no jogo com /vincular (vale por 10 minutos).' };
  return { kind: 'error', message: 'Não foi possível vincular agora. Tente de novo em instantes.' };
}

/** Chama a RPC; devolve o resultado ja interpretado. `supabase` e injetado para teste. */
export async function redeemCode(supabase, rawCode) {
  const code = normalizeCode(rawCode);
  if (!CODE_RE.test(code)) return { kind: 'error', message: 'O código tem 6 letras/números (ex.: K7M2QX).' };
  try {
    return interpretRedeem(await supabase.rpc('redeem_link_code', { p_code: code }));
  } catch {
    return { kind: 'error', message: 'Não foi possível falar com o servidor. Verifique sua conexão.' };
  }
}

// Two-factor authentication (TOTP) helpers.
// The REAL enforcement lives in the database (see supabase/migrations/007_enforce_mfa.sql): a password-only
// session ("aal1") cannot write anything once the account has 2FA, and staff need "aal2". The screens in this
// file are only the user interface for that.
import { supabase } from './supabase.js';

export async function assurance() {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return data || { currentLevel: null, nextLevel: null };
}

// Logged in with password but the 2FA code was not given yet.
export async function needsChallenge() {
  const a = await assurance();
  return a.nextLevel === 'aal2' && a.currentLevel !== 'aal2';
}

export async function verifiedFactor() {
  const { data } = await supabase.auth.mfa.listFactors();
  return (data?.totp || []).find((f) => f.status === 'verified') || null;
}

export async function verifyCode(factorId, code) {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: String(code).replace(/\s/g, '') });
  return error ? error.message : null;
}

// Starts enrollment: removes abandoned (unverified) factors first, then asks for a new secret.
export async function startEnrollment() {
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of (list?.all || []).filter((x) => x.status === 'unverified')) {
    await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `FR32 ${new Date().toISOString().slice(0, 10)}` });
  if (error) throw new Error(error.message);
  // Supabase returns the QR as raw SVG markup. Shown through <img> as a data URI, so any markup in it is inert
  // (images cannot run scripts). Anything that is not an SVG is dropped and the manual key is shown instead.
  const raw = String(data.totp.qr_code || '');
  let qr = '';
  if (raw.startsWith('data:image/svg+xml')) qr = raw;
  else if (/^\s*(<\?xml|<svg)/.test(raw)) qr = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
  return { factorId: data.id, secret: data.totp.secret, qr };
}

export async function disable(factorId) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  return error ? error.message : null;
}

export const translateMfa = (message) => {
  if (/invalid.*(totp|code)|code.*invalid|verification failed/i.test(message)) return 'Código incorreto ou expirado. Confira o app e tente de novo.';
  if (/rate|too many/i.test(message)) return 'Muitas tentativas. Aguarde um minuto.';
  return message;
};

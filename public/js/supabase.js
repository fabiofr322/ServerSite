import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

// Throws a readable error instead of returning { error }.
export async function must(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

export async function currentSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function isAdmin() {
  const session = await currentSession();
  if (!session) return false;
  const { data } = await supabase.rpc('is_admin');
  return data === true;
}

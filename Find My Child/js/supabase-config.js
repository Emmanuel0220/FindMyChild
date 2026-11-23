const SUPABASE_URL = 'https://nhconellvnbkvhozwshp.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_sgSvcpmsWgAAMiH6u5KUtg_JwlK4hW3';

if (window.supabase) {
  window.fmcSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} else {
  console.error('No se cargó el SDK de Supabase desde el CDN.');
}
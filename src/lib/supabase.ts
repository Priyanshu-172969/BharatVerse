import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

function validateConfig(): string | null {
  if (!supabaseUrl || !supabaseUrl.trim()) {
    return 'Missing VITE_SUPABASE_URL environment variable. Configure .env from .env.example to connect to your BharatVerse archive.';
  }
  if (!supabaseAnonKey || !supabaseAnonKey.trim()) {
    return 'Missing VITE_SUPABASE_ANON_KEY environment variable. Configure .env from .env.example to connect to your BharatVerse archive.';
  }
  try {
    const parsed = new URL(supabaseUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'VITE_SUPABASE_URL must be a valid HTTP or HTTPS URL.';
    }
  } catch {
    return 'VITE_SUPABASE_URL is not a valid URL.';
  }
  return null;
}

export const supabaseConfigError = validateConfig();
export const isSupabaseConfigured = supabaseConfigError === null;

export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured ? supabaseUrl! : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey! : 'placeholder-anon-key',
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  },
);

export default supabase;

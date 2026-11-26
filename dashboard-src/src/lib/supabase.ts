import { createClient } from '@supabase/supabase-js';

// Public values (safe in a browser). Overridable via .env.production. Never put the secret key here.
const url = (import.meta.env.VITE_SUPABASE_URL as string) || 'https://xamjhwkclcftbyjpzvnq.supabase.co';
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string) || 'sb_publishable_Gq_qXLbuG3hwyFxi-_Ou3g_5HFGBVEM';

// Only the public (publishable) key lives here. Every rule is enforced by
// Row Level Security in the database, exactly as for the mobile app.
export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    storageKey: 'hj-hospital-dashboard',
  },
});

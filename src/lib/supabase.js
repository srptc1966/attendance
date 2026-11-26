import { createClient } from '@supabase/supabase-js';

let envUrl = import.meta.env.VITE_SUPABASE_URL;
let envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (envUrl) envUrl = String(envUrl).trim().replace(/^['"]|['"]$/g, '');
if (envKey) envKey = String(envKey).trim().replace(/^['"]|['"]$/g, '');

if (!envUrl || !envUrl.startsWith('http') || !envKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in environment configuration.');
}

export const supabase = createClient(envUrl, envKey);

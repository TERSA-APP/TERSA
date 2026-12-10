import { createClient } from '@supabase/supabase-js';

// Adresse et clé PUBLIQUE du projet Supabase « tersa ».
// Cette clé est faite pour être visible dans le site : la sécurité est assurée
// par les règles de la base (chaque portail ne voit que ses données).
const DEFAULT_URL = 'https://yoiypuhlrwsfdkieeyyf.supabase.co';
const DEFAULT_KEY = 'sb_publishable_C-6KT5QpfxqL2n5xeqKQUQ_KDiClCnA';

const url = import.meta.env.VITE_SUPABASE_URL || DEFAULT_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_KEY;
const demo = import.meta.env.VITE_DEMO === '1';

// Sans configuration (ou avec VITE_DEMO=1), Tersa fonctionne en « mode démo » : données gardées sur cet appareil.
export const supabase = !demo && url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
export const isDemo = !supabase;

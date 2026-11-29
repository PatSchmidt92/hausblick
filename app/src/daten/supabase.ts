import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Die Werte kommen aus .env.local (siehe .env.example).
// Fehlen sie, ist supabase = null und die App läuft im Demo-Modus.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

export const demoModus = supabase === null;

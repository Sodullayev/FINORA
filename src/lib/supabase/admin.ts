import "server-only";

import { createClient } from "@supabase/supabase-js";
import { supabaseEnvironment } from "./config";

export function createAdminClient() {
  const config = supabaseEnvironment();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!config || !secret) return null;
  return createClient(config.url, secret, {
    auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false },
  });
}

export function createIsolatedAuthClient() {
  const config = supabaseEnvironment();
  if (!config) throw new Error("Supabase configuration is missing.");
  return createClient(config.url, config.key, {
    auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false },
  });
}

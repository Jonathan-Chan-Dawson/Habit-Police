import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

let client: SupabaseClient | undefined;

// Auth only. The app reads and writes its data through FastAPI, never directly.
// Call this from effects and handlers: the static web export has no browser storage.
export function supabase(): SupabaseClient | undefined {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
  if (!url || !key) return;
  client ??= createClient(url, key, {
    auth: {
      // Supabase already uses localStorage in browsers.
      ...(Platform.OS !== 'web' && { storage: AsyncStorage }),
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  });
  return client;
}

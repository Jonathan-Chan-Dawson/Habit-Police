import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

// Kept on this device only. Reports and drafts are never stored here.
const schema = z.object({
  name: z.string().max(30).catch(''),
  still: z.boolean().catch(false),
  humor: z.enum(['Off', 'Moderate', 'High']).catch('Moderate'),
  guidance: z.enum(['Quick', 'Balanced', 'Guided']).catch('Balanced'),
  suggestions: z.boolean().catch(true),
});
export type Preferences = z.infer<typeof schema>;
export const defaults: Preferences = schema.parse({});

const key = (owner: string) => 'habit-police:preferences:' + owner;

export async function loadPreferences(owner: string): Promise<Preferences> {
  try {
    const saved = await AsyncStorage.getItem(key(owner));
    return saved ? schema.parse(JSON.parse(saved)) : defaults;
  } catch {
    // Blocked or damaged storage must never stop the app from opening.
    return defaults;
  }
}
export function savePreferences(owner: string, value: Preferences) {
  AsyncStorage.setItem(key(owner), JSON.stringify(value)).catch(() => {});
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { journalSchema } from '../features/daily/model.ts';
import { guidanceSchema } from './wire.ts';
import type { BeanTurn } from './precinct';

// Preserve saved mute and volume choices from the original three-position controls.
function volume(initial: number) {
  return z.preprocess(
    (v) => (v === 'Off' ? 0 : v === 'Soft' ? initial : v === 'Full' ? 100 : v),
    z.number().min(0).max(100).catch(initial),
  );
}

export const seasons = [
  'Off',
  'Automatic',
  'Christmas',
  'New Year',
  'Valentine',
  'Halloween',
  'Autumn',
  'Spring',
  'Lunar New Year',
  'Diwali',
  'Summer',
] as const;
export type Season = (typeof seasons)[number];
export function currentSeason(choice: Season, now = new Date()) {
  if (choice !== 'Automatic') return choice;
  // Local fixed dates only. Movable festivals and hemisphere-specific seasons are manual.
  const date = (now.getMonth() + 1) * 100 + now.getDate();
  if (date >= 1218 && date <= 1226) return 'Christmas';
  if (date >= 1230 || date <= 104) return 'New Year';
  if (date === 214) return 'Valentine';
  if (date === 1031) return 'Halloween';
  return 'Off';
}

// Kept on this device only. Reports and drafts are never stored here.
const schema = z.object({
  name: z.string().max(30).catch(''),
  season: z.enum(seasons).catch('Off'),
  visitors: z.boolean().catch(true),
  still: z.boolean().catch(false),
  desk: z.boolean().catch(false),
  jailBackground: z.boolean().catch(false),
  academyBackground: z.boolean().catch(false),
  backgroundHintDismissed: z.boolean().catch(false),
  showShift: z.boolean().catch(true),
  sunday: z.boolean().catch(false),
  moodTray: z.boolean().catch(false),
  tapGame: z.boolean().catch(true),
  humor: z.enum(['Off', 'Moderate', 'High']).catch('Moderate'),
  guidance: z.enum(['Quick', 'Balanced', 'Guided']).catch('Balanced'),
  effects: volume(60),
  timerAlarm: z.boolean().catch(true),
  musicVolume: volume(35),
  // Older profiles only stored volume. Never assume they opted into playback.
  radio: z.preprocess(
    (v) => (v === 'Patrol' ? 'Footprints' : v === 'Night' ? 'Blue Hour' : v),
    z
      .enum(['Off', 'Mix', 'Stakeout', 'Lamplight', 'Footprints', 'Blue Hour', 'Pursuit'])
      .catch('Off'),
  ),
  suggestions: z.boolean().catch(true),
});
export type Preferences = z.infer<typeof schema>;
export const defaults: Preferences = schema.parse({ radio: 'Off' });

const key = (owner: string) => 'habit-police:preferences:' + owner;

export async function loadPreferences(owner: string): Promise<Preferences> {
  try {
    const saved = await AsyncStorage.getItem(key(owner));
    if (!saved) return defaults;
    const raw = JSON.parse(saved);
    const prefs = schema.parse(raw);
    // Before the department switches, holiday art ignored the classic desk switch.
    if (!('jailBackground' in raw) && prefs.season !== 'Off') prefs.desk = true;
    return prefs;
  } catch {
    // Blocked or damaged storage must never stop the app from opening.
    return defaults;
  }
}
export function savePreferences(owner: string, value: Preferences) {
  AsyncStorage.setItem(key(owner), JSON.stringify(value)).catch(() => {});
}

// A single opt-in snapshot, separate from drafts and never restored into a request automatically.
const chatSchema = z
  .array(
    z.object({
      mode: z.enum(['General', 'Mission', 'Listen', 'Advice', 'Investigate']).optional(),
      note: z.string().max(5000),
      answer: guidanceSchema,
      draftSteps: z.array(z.string().max(400)).max(40).optional(),
    }),
  )
  .min(1)
  .max(6);
const chatKey = (owner: string) => 'habit-police:bean-chat:' + owner;
export async function readChat(owner: string) {
  const raw = await AsyncStorage.getItem(chatKey(owner));
  return raw ? chatSchema.parse(JSON.parse(raw)) : undefined;
}
export function writeChat(owner: string, turns?: BeanTurn[]) {
  return turns
    ? AsyncStorage.setItem(chatKey(owner), JSON.stringify(chatSchema.parse(turns)))
    : AsyncStorage.removeItem(chatKey(owner));
}

// Resume UI state only. Server records remain authoritative for start, pause and outcomes.
const workspace = z.object({
  journal: journalSchema.optional(),
  pins:z.array(z.string()).default([]),
  weekdays:z.record(z.string(),z.array(z.number().int().min(0).max(6))).default({}),
  notes:z.record(z.string(),z.object({day:z.string(),value:z.enum(['Small step','Avoided','Close call','It happened'])})).default({}),
  steps: z.record(z.string(), z.array(z.string().max(400)).max(40)).default({}),
  checks: z.record(z.string(), z.array(z.number().int().nonnegative())),
  offsets: z.record(z.string(), z.number().int()),
});
export type ShiftNote = z.infer<typeof workspace>["notes"][string];
export async function loadWorkspace(owner: string) {
  const raw = await AsyncStorage.getItem('habit-police:missions:' + owner);
  return raw ? workspace.parse(JSON.parse(raw)) : undefined;
}
export function saveWorkspace(owner: string, value: z.infer<typeof workspace>) {
  return AsyncStorage.setItem('habit-police:missions:' + owner, JSON.stringify(value));
}

// Only explicit detective decisions persist. Reports and chat drafts stay separate.
const memorySchema = z.object({
  orders: z.record(z.string(), z.string()),
  reviews: z.record(
    z.string(),
    z.object({ status: z.string(), correction: z.string().optional() }),
  ),
});
const memoryKey = (owner: string) => 'habit-police:memory:' + owner;
export async function readMemory(owner: string) {
  const raw = await AsyncStorage.getItem(memoryKey(owner));
  return raw ? memorySchema.parse(JSON.parse(raw)) : undefined;
}
export function writeMemory(owner: string, value: z.infer<typeof memorySchema>) {
  return AsyncStorage.setItem(memoryKey(owner), JSON.stringify(value));
}

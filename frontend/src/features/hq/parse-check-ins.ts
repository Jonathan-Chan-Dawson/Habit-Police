import type { Member } from '../../services/precinct';
import { sensitive } from '../../services/guidance.ts';
import { dateKey, goalFor, maxAmount, unitName, type Goal, type Journal } from '../agenda/model.ts';

export type CheckInDraft = {
  id: string;
  day: string;
  amount: number;
  note?: 'Avoided' | 'Close call' | 'It happened';
  before: number;
  ambiguous?: boolean;
  increment?: number;
  detail?: string;
  candidates?: string[];
};

const small = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const numberWords = new RegExp('\\b(' + tens.join('|') + ')(?:[ -](' + small.slice(1, 10).join('|') + '))?\\b|\\b(' + small.join('|') + ')\\b', 'g');
const week = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const datePattern = /\b(?:day before yesterday|yesterday|last night|today|tonight|this (?:morning|afternoon|evening)|(?:last |this )?(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)|\d{4}-\d{1,2}-\d{1,2}|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?) \d{1,2}(?:st|nd|rd|th)?(?:,? \d{4})?|\d{1,3} days? ago)\b/g;

function resolveDay(phrase: string, today: string) {
  if (phrase === 'yesterday' || phrase === 'last night') return dateKey(today, -1);
  if (phrase === 'day before yesterday') return dateKey(today, -2);
  if (phrase.endsWith(' ago')) return dateKey(today, -parseInt(phrase, 10));
  const weekday = week.indexOf(phrase.replace(/^(last|this) /, '').slice(0, 3));
  if (weekday !== -1) {
    const current = new Date(today + 'T12:00:00').getDay();
    if (phrase.startsWith('this ') && (weekday + 6) % 7 > (current + 6) % 7) return;
    const delta = (current - weekday + 7) % 7;
    return dateKey(today, -(delta || (phrase.startsWith('last ') ? 7 : 0)));
  }
  const month = months.indexOf(phrase.slice(0, 3));
  if (month < 0 && !phrase.includes('-')) return today;
  const parts = phrase.match(/\d+/g) ?? [];
  const [year, m, d] = month < 0 ? parts : [parts[1] ?? today.slice(0, 4), String(month + 1), parts[0]];
  if (!year || !m || !d) return;
  const key = [year, m.padStart(2, '0'), d.padStart(2, '0')].join('-');
  return key <= today && dateKey(key, 0) === key ? key : undefined;
}

// Aliases describe a habit, never a portrait. Match the whole action so a
// mention like “I watched a video about reading” cannot qualify as reading.
const aliases: [RegExp, RegExp][] = [
  [/^(?:read|reading)(?: (?:book|chapter|novel))?$/, /\b(?:read|reading|books?)\b/],
  [/^(?:study|studied|studying|focused study|did homework)$/, /\b(?:stud(?:y|ying)|homework)\b/],
  [/^(?:(?:playing|played|practice|practiced|practicing) )?guitar(?: practice)?$/, /\bguitar\b/],
  [/^(?:exercise|exercised|worked out|workout|went to gym)$/, /\b(?:exercis\w*|work ?outs?|gym)\b/],
  [/^(?:(?:took|went for|had) )?(?:morning )?(?:walk|walked|walking)$/, /\bwalk(?:s|ing)?\b/],
  [/^(?:cleared|cleaned|tidied|clear|clean) (?:off )?desk$/, /\bdesk\b/],
  [/^(?:drank |had |drink )?(?:of )?(?:water|hydrate|hydrated)$/, /\b(?:water|hydrat\w*)\b/],
  [/^(?:doom ?)?scroll(?:ed|ing)?(?: (?:in bed|on (?:instagram|tiktok)))?$/, /scroll/],
  [/^procrastinat(?:e|ed|ion|ing)$/, /procrastinat/],
  [/^(?:oversleep|oversleeping|overslept|slept in|hit snooze)$/, /oversleep|snooz/],
  [/^(?:daydream(?:ed|ing)?|zoned out)$/, /daydream/],
  [/^(?:sta(?:y|yed|ying) up late|went to bed late)$/, /stay(?:ing)? up late|late night/],
  [/^(?:impulse (?:buy|buying|bought|shopping)|bought something on impulse)$/, /impulse (?:buy|shop)/],
  [/^(?:bit|bite|biting) nails$/, /nail bit|bit.*nails/],
];
const normalize = (s: string) => s.toLowerCase().replace(/[-_]/g, ' ').replace(/\b(?:my|the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim();

function matches(action: string, roster: Member[], jailOnly: boolean) {
  const people = roster.filter(m => !m.archived && (!jailOnly || m.kind === 'jail'));
  const subject = normalize(action.replace(/^(?:practi[cs]ed|played|finished|completed|did|worked on|spent(?: time)? on) /, ''));
  if (!subject) return [];
  const names = people.filter(m => [normalize(m.habit), normalize(m.name ?? '')].includes(subject));
  if (names.length) return names;
  const alias = aliases.find(([pattern]) => pattern.test(subject))?.[1];
  if (alias) return people.filter(m => alias.test(normalize(m.habit)));
  // Custom habits can be addressed by name, a practiced skill or a regular past tense.
  const base = subject.replace(/^(\w+)ied\b/, '$1y').replace(/^(\w+)ed\b/, '$1');
  return people.filter(m => {
    const habit = normalize(m.habit).replace(/^(?:practice|play|do) | practice$/g, '');
    return habit === subject || habit === base || habit === base.replace(/^(\w+)/, '$1e') ||
      habit === base.replace(/^(\w+)/, '$1ing');
  });
}

type Quantity = { amount: number; unit: Goal['unit']; more: boolean };
function quantity(value: string, unit: string, more: boolean): Quantity {
  if (/^(?:h|m)/.test(unit)) return { amount: +value * (unit[0] === 'h' ? 60 : 1), unit: 'Minutes', more };
  return { amount: +value, unit: unit.startsWith('p') ? 'Pages'
    : unit.startsWith('glass') ? 'Glasses' : 'Count', more };
}

function propose(member: Member, day: string, journal: Journal, note: CheckInDraft['note'],
  count: Quantity | undefined, total: boolean, more: boolean): CheckInDraft | undefined {
  const id = member.id;
  const before = journal.entries[day]?.[id]?.amount ?? 0;
  if (member.kind === 'jail') {
    if (count?.amount === 0) return;
    return { id, day, before, amount: 0, note: note ?? 'It happened' };
  }
  const goal = goalFor(journal, id, day);
  if (goal.unit === 'Check') {
    if (!count) return { id, day, before, amount: 1 };
    if (!count.amount) return;
    const unit = count.unit === 'Minutes' ? 'minute' + (count.amount === 1 ? '' : 's')
      : unitName({ ...goal, unit: count.unit }, count.amount);
    return { id, day, before, amount: 1, detail: count.amount + ' ' + unit + ' · Only a check-off will be saved.' };
  }
  if (!count || count.unit !== goal.unit || (count.amount === 0 && !total)) return;
  const amount = more ? before + count.amount : count.amount;
  if (amount > maxAmount) return;
  if (more) return { id, day, before, amount, increment: count.amount };
  if (!total && before > 0 && (before === amount || goal.unit === 'Minutes')) {
    return { id, day, before, amount: before, increment: amount, ambiguous: true, detail: 'Is this the same session or an additional one?' };
  }
  return { id, day, before, amount };
}

// A local parser for draft review only. It never creates a habit, files a report,
// awards XP or changes the journal. Unsupported language stays in ordinary chat.
export function parseCheckIns(text: string, day: string, roster: Member[], journal: Journal): CheckInDraft[] {
  if (text.length > 5000 || sensitive(text) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || dateKey(day, 0) !== day) return [];
  const drafts: CheckInDraft[] = [];
  const input = text.toLowerCase().replace(/[’‘]/g, "'").replace(/\b(?:an?|one) hour and a half\b/g, '90 minutes')
    .replace(/\bhalf an hour\b/g, '30 minutes').replace(/\b(?:an?|one) (hour|minute|page|glass)\b/g, '1 $1')
    .replace(numberWords, (_, t, u, s) => String(s ? small.indexOf(s) : 20 + 10 * tens.indexOf(t) + (u ? small.indexOf(u) : 0)))
    .replace(/\b(\d+)\s*(?:hours?|hrs?|h) (?:and )?(\d+)\s*(?:minutes?|mins?|m)\b/g,
      (_, hours, minutes) => (+hours * 60 + +minutes) + ' minutes');
  for (const sentence of input.replaceAll('?', '?\n').split(/[.!;\n]+/)) {
    if (!sentence.trim() || /[?@"“”]|\b(?:tomorrow|next|later today|in advance|last (?:week|month|year|weekend)|other day|someday|recently|soon|usually|always|every day|used to|if|maybe|might|would|should|will|gonna|going to|planning|plan to|intend|wish|hope|want|need to|trying to|tempted|afraid|worried|frustrated|hate|love|feel|felt|struggle|struggling|thinking|said|says|friend|brother|sister|he|she|they|remind|help me|can you|could you|let's)\b|'ll\b/.test(sentence)) continue;
    const dates: string[] = [];
    const marked = sentence.replace(datePattern, date => {
      dates.push(resolveDay(date, day) ?? '');
      return ' @' + (dates.length - 1) + ' ';
    });
    if (dates.includes('') || /\d[/-]\d|\b(?:yesterday|ago|last|recently|weekend|weeks?|months?|years?|upcoming|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/.test(marked)) continue;
    if (/@\d+ (?:or |and |to |through )?@\d+/.test(marked.replace(/\s+/g, ' '))) continue;
    let date = dates.length === 1 ? dates[0] : day;
    // “I forgot to study and read” is not evidence of reading either.
    let uncertain = false;
    for (const raw of marked.split(/,|\b(?:and|then|but)\b/)) {
      const part = raw.replace(/@(\d+)/g, (_, i) => { date = dates[+i]; return ' '; }).replace(/\s+/g, ' ').trim();
      if (uncertain && !/^(?:i|avoided|resisted|didn't|did not)\b/.test(part)) continue;
      uncertain = /\b(?:almost|never|didn't|did not|couldn't|can't|forgot|tried|failed|skipped|intend(?:ed)?|plans?|planned|no plans|supposed to)\b/.test(part);
      if (!part || !date || /\b(?:almost|nearly|forgot|skipped|failed|stopped|couldn't|can't|never|wasn't|isn't|was|were|he|she|they|we|you|about|instead of|to do|not yet)\b|[-+]\d/.test(part)) continue;
      const total = /\b(?:only|actually|total|altogether|in all|so far|correction|correct|change|set|update|replace|meant|mistake)\b| not \d+$/.test(part);
      const command = /^(?:please )?(?:log|record|add|mark|check off|set|correct|change|update|replace)\b/.test(part);
      const subject = /^i(?:'ve)?\b/.test(part);
      let action = part.replace(/^(?:please )?(?:log|record|mark|check off|set|correct|change|update|replace)\b/, '')
        .replace(/ not \d+$/, '')
        .replace(/^(?:i(?:'ve)?\s+)?(?:have\s+)?/, '').replace(/\b(?:just|also|actually|only|finally|already|in total|total|altogether|in all|so far|as done)\b/g, ' ').trim();
      let note: CheckInDraft['note'];
      const resisted = /^(?:(?:resisted|fought off|overcame)(?: the urge to)?|(?:had a )?close call (?:with|on))\b/;
      if (resisted.test(action)) {
        note = 'Close call';
        action = action.replace(resisted, '');
      } else if (/^(?:avoided|stayed away from|didn't|did not|haven't|have not|no)\b/.test(action)) {
        note = 'Avoided';
        action = action.replace(/^(?:avoided|stayed away from|didn't|did not|haven't|have not|no)\b/, '');
      }
      if (/\b(?:not|didn't|no|resist|avoid|without|could|almost|tried)\b/.test(action)) continue;
      let count: Quantity | undefined;
      let invalid = false;
      action = action.replace(/\b(\d+)\s*(?:(more|extra|additional) )?(minutes?|mins?|m|hours?|hrs?|h|pages?|pgs?|glasses|glass|times?|reps?|counts?)\b/g,
        (_, value, plus, unit) => {
          if (count) invalid = true;
          count = quantity(value, unit, !!plus);
          return ' ';
        });
      if (invalid) continue;
      const more = !!count?.more || /\b(?:another|additional|extra|more|added|add)\b/.test(action);
      const reported = count && /^(?:spent|logged)\b/.test(action);
      action = action.replace(/\b(?:another|additional|extra|more|added|add)\b/g, ' ').trim()
        .replace(/^(?:spent(?:\s+on)?|logged(?:\s+of)?|of|for|to)\s+/, '').replace(/\s+(?:for|on|to|in|by)$/, '').trim();
      if (!count) {
        const reps = action.match(/^(?:did |completed )?(\d+)\s+([^\d]+)$/);
        if (reps) {
          count = quantity(reps[1], 'count', more);
          action = 'did ' + reps[2];
        }
      }
      if (action === 'water' && count?.unit === 'Glasses') action = 'drank water';
      action = action.replace(/^(drank|had)\s+of water$/, '$1 water').replace(/\s+/g, ' ');
      const completed = /^(?:read|did|played|practi[cs]ed|studied|drank|walked|went|took|had|ran|slept|overslept|hit|bought|bit|impulse bought|checked off|worked out|worked on|[a-z]+ed)\b/.test(action);
      if (!note && !command && !completed && !reported && !(count && !subject)) continue;
      const members = matches(action, roster, !!note).filter(m => m.kind === 'academy' || note || completed);
      if (!members.length) continue;
      if (members.length > 1) {
        const status = members.every(m => m.kind === 'jail') ? note ?? 'It happened' : undefined;
        drafts.push({ id: '', day: date, before: 0, amount: status ? 0 : count?.amount ?? 1,
          candidates: members.map(m => m.id), detail: 'Which habit did you mean?', ...(status && { note: status }) });
        continue;
      }
      const id = members[0].id;
      const index = drafts.findIndex(d => d.id === id && d.day === date);
      const existing = drafts[index];
      const draft = propose(members[0], date, journal, note, count, total, more);
      if (!draft) continue;
      if (!existing) drafts.push(draft);
      else if (more && draft.increment && existing.amount + draft.increment <= maxAmount) {
        draft.amount = existing.amount + draft.increment;
        drafts[index] = draft;
      } else if (existing.note !== 'It happened' || total) drafts[index] = draft;
    }
  }
  return drafts;
}

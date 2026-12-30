import { sensitive } from '../../services/guidance.ts';
import { basic, dateKey } from './model.ts';
import { firstScheduled, routineSchema, type Routine } from './routines.ts';

const weekday = 'sun(?:day)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?';
const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const weekdayIndex = (word: string) => weekdays.indexOf(word.toLowerCase().slice(0, 3));
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const namedDate = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?) \\d{1,2}(?:st|nd|rd|th)?(?: \\d{4})?';
const datePattern = new RegExp('\\b(?:(?:on|for|by|starting)\\s+)?(day after tomorrow|tomorrow|today|tonight|in \\d{1,3} days?|\\d{4}-\\d{2}-\\d{2}|' + namedDate + '|(?:next |this )?(?:' + weekday + '))\\b', 'i');
const repetition = new RegExp('\\b(?:(?:every|each)\\s+(day|weekdays?|weekends?|morning|afternoon|evening|night|(?:' + weekday + ')(?:(?:,\\s*| and | & )(?:' + weekday + '))*)|daily|weekdays|weekends|nightly|(?:' + weekday + ')s)\\b', 'i');
const clock = /\b(?:(?:at|by|for)\s+(\d{1,2}(?::\d{2})?(?:\s*[ap]m)?|noon|midnight)|(\d{1,2}(?::\d{2})?\s*[ap]m|\d{1,2}:\d{2}|noon|midnight))\b(?!\s*(?:minutes?|mins?|hours?|pages?|days?)\b)/i;
const request = /^(?:please\s+)?(?:(?:can|could|would) you\s+)?(?:please\s+)?(add|schedule|create|make|put|remind me|set (?:a )?reminder|i (?:need|have|want) to|tasks?|to-?do(?: list)?)\b[:\s-]*/i;
const verb = /^(?:call|buy|take|pick|drop|bring|finish|return|submit|send|pay|write|read|wash|clean|pack|exercise|walk|study|meet|email|text|book|do|check|review|go|plan|start|make|set|water|practice|work|prepare|cook|run|visit|order|collect|renew|update|file|feed|print|sign|mail|collect|shop|attend|fix|fold|tidy|post|cancel|schedule|change|drink|meditate|stretch)\b/i;
const clean = (value: string) => value.trim().replace(/^[•*-]\s*|^\d+[.)]\s*/, '').replace(/^[\s,:-]+|[\s,:.!?;-]+$/g, '').replace(/\s+/g, ' ');
const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function localDate(token: string, day: string) {
  if (/^\d{4}-/.test(token)) return token;
  const month = months.indexOf(token.slice(0, 3));
  if (month !== -1) {
    const [number, year] = token.match(/\d+/g)!;
    const suffix = '-' + String(month + 1).padStart(2, '0') + '-' + number.padStart(2, '0');
    return (year || Number(day.slice(0, 4)) + Number(suffix < day.slice(4))) + suffix;
  }
  if (token === 'today' || token === 'tonight') return day;
  if (token === 'tomorrow') return dateKey(day, 1);
  if (token === 'day after tomorrow') return dateKey(day, 2);
  if (token.startsWith('in ')) return dateKey(day, Number(token.split(' ')[1]));
  const index = weekdayIndex(token.replace(/^(?:next|this) /, ''));
  const offset = (index - new Date(day + 'T12:00:00').getDay() + 7) % 7;
  return dateKey(day, offset || (token.startsWith('next ') ? 7 : 0));
}

function localTime(value: string, block: Routine['block']) {
  const token = value.replace(/\s/g, '').toLowerCase();
  if (token === 'noon') return '12:00';
  if (token === 'midnight') return '00:00';
  const [hours, minutes = '00'] = token.replace(/[ap]m$/, '').split(':');
  let hour = Number(hours);
  if (token.endsWith('m')) {
    if (hour < 1 || hour > 12) return 'invalid';
    hour = hour % 12 + (token.endsWith('pm') ? 12 : 0);
  } else if (!token.includes(':') && hour >= 1 && hour <= (block === 'Evening' ? 11 : 7) && block !== 'Morning') {
    // Bare "at 4" follows the daytime convention. The review always shows the exact time.
    hour += 12;
  }
  return String(hour).padStart(2, '0') + ':' + minutes;
}

// Keep the language deliberately narrow. A partial interpretation of a list is
// worse than leaving it intact for the person who wrote it.
function parse(text: string, day: string, inForm: boolean): Routine[] {
  const input = text.trim().replace(/^(?:(?:hey|ok) )?(?:officer )?bean[,\s]+/i, '');
  if (!input || input.length > 2000 || sensitive(input) || !/^\d{4}-\d\d-\d\d$/.test(day) || dateKey(day, 0) !== day) return [];
  if (!inForm && /\b(?:maybe|should|might|already|didn['’]t|don['’]t|logged|completed|yesterday|last night|last week|how to|how do|why do|my progress)\b/i.test(input)) return [];
  const result: Routine[] = [];
  const explicitList = /^(?:add\b|tasks?\s*:|to-?do(?: list)?\s*:)/i.test(input) && /[\n;]/.test(input);
  const sections = input.replace(/(\d)\s*([ap])\.m\./gi, '$1$2m').replace(/(\d), (\d{4})\b/g, '$1 $2')
    .split(/(?:[.!]\s+|\n+|;\s*)/).filter(s => s.trim());
  if (sections.length > 21) return [];
  for (const section of sections) {
    let line = clean(section);
    const routine = line.match(/^(?:make|create|add) (?:an? )?(morning|evening|afternoon|night) routine (?:with|for|to)\s+(.+)$/i);
    if (routine) {
      const block = routine[1].toLowerCase() === 'night' ? 'Evening' : capitalize(routine[1].toLowerCase());
      const steps = routine[2].split(/,\s*(?:and\s+)?|\s+and\s+/i).map(s => capitalize(clean(s)));
      const item = routineSchema.safeParse({ id: 'draft-' + result.length, title: block + ' routine', block,
        once: false, goal: basic, start: day, time: '', days: [], steps });
      if (!item.success) return [];
      result.push(item.data);
      continue;
    }
    const leading = line.match(datePattern);
    let start = day;
    if (leading?.index === 0) {
      start = localDate(leading[1].toLowerCase(), day);
      line = clean(line.slice(leading[0].length));
    }
    const command = line.match(request);
    const imperative = verb.test(line) && !!(leading || line.match(repetition) || line.match(clock));
    if (!inForm && !explicitList && !command && !imperative) return [];
    if (!inForm && !command && (/\?$/.test(section) || /^read\b/i.test(line) && !repetition.test(line) && start === day && !/\btomorrow\b/i.test(line))) return [];
    if (!inForm && /^i /i.test(command?.[1] ?? '') && !leading && !repetition.test(line) && !clock.test(line) && !/\band\b/i.test(line)) return [];
    if (/^(?:make|create)\b/i.test(line) && !/\b(?:tasks?|to-?do|reminder|list)\b/i.test(line) && !imperative && !inForm) return [];
    if (command && (!/^make\b/i.test(line) || /^make (?:a )?(?:task|list|to-?do)\b/i.test(line))) line = line.slice(command[0].length);
    const listRequest = /^(?:tasks?|to-?do)/i.test(command?.[1] ?? '') || /^(?:these |the following )?(?:tasks|list)\b/i.test(line)
      || (!verb.test(line) && line.includes(','));
    line = clean(line.replace(/^(?:(?:a|an|these|the following|new) )?(?:tasks?|to-?dos?|reminder|list)\b[:\s-]*/i, '')
      .replace(/^(?:for |to )/i, '').replace(/\s+(?:to|on) (?:my |the )?(?:list|calendar|agenda|to-?do list)$/i, ''));
    if (!line && sections.length > 1 && listRequest) continue;
    const parts: string[] = [];
    for (const piece of line.split(/(,\s*(?:and\s+)?|\s+(?:and(?: then)?|then)\s+)/i)) {
      if (!piece.trim()) continue;
      if (/^(?:,|\s)/.test(piece)) {
        if (parts.length) parts[parts.length - 1] += piece;
      } else if (!parts.length || verb.test(piece) || request.test(piece) || ((listRequest || datePattern.exec(piece)?.index === 0)
        && !/every|each/i.test(parts[parts.length - 1]))) {
        if (parts.length) parts[parts.length - 1] = parts[parts.length - 1].replace(/(?:,\s*|\s+)(?:and(?: then)?|then)?\s*$/i, '');
        parts.push(piece);
      } else parts[parts.length - 1] += piece;
    }
    for (const part of parts) {
      let title = clean(part);
      const reminder = /remind/i.test(command?.[1] ?? '') || /^remind me\b/i.test(title);
      title = title.replace(/^(?:remind me |add |schedule )?(?:to )?/i, '');
      const repeat = title.match(repetition);
      const frequency = (repeat?.[1] || repeat?.[0] || '').toLowerCase();
      const days = frequency.startsWith('weekday') ? [1, 2, 3, 4, 5] : frequency.startsWith('weekend') ? [0, 6]
        : [...new Set(frequency.split(/,\s*| and | & /).map(weekdayIndex).filter(index => index >= 0))];
      if (repeat) title = title.replace(repeat[0], '');
      const when = title.match(datePattern);
      if (when) {
        start = localDate(when[1].toLowerCase(), day);
        title = title.replace(when[0], '');
      }
      const period = title.match(/\b(?:(?:in the|this) )?(morning|evening|night|afternoon)\b/i);
      const name = (period?.[1] ?? frequency).toLowerCase();
      const block = name === 'morning' ? 'Morning' : name === 'afternoon' ? 'Afternoon' :
        /^(?:evening|night|nightly)$/.test(name) || /\btonight\b/i.test(when?.[1] ?? leading?.[1] ?? '') ? 'Evening' : 'Anytime';
      if (period) title = title.replace(period[0], '');
      const at = title.match(clock);
      const time = at ? localTime(at[1] || at[2], block) : '';
      if (at) title = title.replace(at[0], '');
      title = clean(title).replace(/^to\s+/i, '');
      if (!/[\p{L}\p{N}]/u.test(title) || /^(?:i |we |my |how |what |why |when |help |me |habit\b|a habit\b|\d+\s*(?:minutes?|pages?|reps?|mins?)\b)/i.test(title)
        || /\b(?:every|each|weekly|monthly|yesterday|next week|in \d+ (?:hours?|minutes?)|\d+\/\d+)\b/i.test(title)
        || clock.test(title) || datePattern.test(title) || start < day || result.length >= 20) return [];
      const item = routineSchema.safeParse({ id: 'draft-' + result.length, title: capitalize(title), start, time, block,
        days, once: !repeat, goal: basic, reminder });
      if (!item.success) return [];
      result.push(item.data);
    }
  }
  return result;
}

export function parseTasks(text: string, day: string) {
  return parse(text, day, false);
}

// A name in Today is already an explicit task request. Leave simple names on the ordinary path.
export function taskSuggestions(text: string, day: string) {
  const tasks = parse(text, day, true);
  return tasks.length > 1 || request.test(text) || tasks.some(item => item.time || !item.once || item.start !== day || item.block !== 'Anytime')
    ? tasks : [];
}

export function duplicateTask(task: Routine, other: Routine) {
  const name = (item: Routine) => item.title.toLowerCase().trim().replace(/\s+/g, ' ');
  if (name(task) !== name(other) || task.time !== other.time) return false;
  if (task.once && other.once) return task.start === other.start;
  if (task.once !== other.once) {
    const [once, repeat] = task.once ? [task, other] : [other, task];
    return once.start >= repeat.start && (!repeat.days.length ||
      repeat.days.includes(new Date(once.start + 'T12:00:00').getDay()));
  }
  return firstScheduled(task) >= firstScheduled(other) && [...task.days].sort().join() === [...other.days].sort().join();
}

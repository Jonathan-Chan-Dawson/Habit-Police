import type { DraftReference, ManualCharacter, Mission, Member, Report } from './precinct';

// Local examples only. Neither an inference service nor a substitute for the provider safety flag.
export function sensitive(text: string) {
  return /\b(self[ -]?harm\w*|suicid\w*|abuse\w*|abusive|eating disorders?|anorexia|bulimia|hurt myself|kill myself|end my life|want to die)\b/i.test(
    text,
  );
}
export const support =
  'I’m listening. Please reach out to someone you trust or a crisis line. If you’re in immediate danger, contact local emergency services.';
export function observations(text: string) {
  const found = new Set<string>();
  if (sensitive(text)) return [];
  for (const part of text
    .toLowerCase()
    .replaceAll('’', "'")
    .split(/[.!?;]|\bbut\b/)) {
    if (
      /\b(if|would|could|didn't|never|not|avoided|yesterday|used to|last week|planning|want|friend|said|remember|might|wish)\b/.test(
        part,
      )
    )
      continue;
    const me = part.match(/\bi (?:kept |started |was |am )?(.+)/)?.[1];
    if (!me) continue;
    for (const action of me.split(/,|\band (?:then )?(?:i )?/)) {
      if (
        /^(scroll(?:ed|ing)|opened (?:my |the )?phone|checked social media)\b/.test(action.trim())
      )
        found.add('Scrolling');
      if (/^(studied|studying|read a chapter)\b/.test(action.trim())) found.add('Study');
      if (/^(overslept|hit snooze)\b/.test(action.trim())) found.add('Oversleeping');
      if (/^daydreamed\b/.test(action.trim())) found.add('Daydreaming');
      if (/^procrastinated\b/.test(action.trim())) found.add('Procrastination');
    }
  }
  return [...found];
}

export function suggestion(text: string, previous?: Mission, tip?: string) {
  if (sensitive(text)) return support;
  if (/huge|overwhelm|too big/i.test(text)) return 'Open the assignment and try just one question.';
  if (/unclear|confus/i.test(text)) return 'Read the instructions and underline the first action.';
  if (previous?.result === 'worked') return previous.title;
  if (previous?.result === 'partly')
    return 'Try only the first step — ' + previous.title.split(/[.!?]/)[0] + '.';
  if (previous?.result === 'didnt')
    return 'Change the setting. Clear a workspace and put one useful item in reach.';
  if (/phone|scroll|distract/i.test(text)) return 'Put your phone out of reach for two minutes.';
  if (/tired|energy|exhaust/i.test(text))
    return 'Set out one thing you’ll need when you have more energy.';
  return tip || 'Write down the smallest action you could take in two minutes.';
}

// Only extract an explicit timed goal. Never infer a checklist from prose.
export function missionDraft(text: string) {
  const [first, ...lines] = text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const match = first
    ?.replace(/^I want (?:a small mission )?to\s+/i, '')
    .match(
      /^((?:study|read|write|practice|walk|run|stretch|clean|review|work on|finish|organize|draw|exercise|meditate|revise|focus on|learn|do|tidy)\b[^.!?]*)\s+for\s+(\d{1,3})\s*min(?:ute)?s?[.!]?$/i,
    );
  if (!match || match[1].length > 400 || +match[2] < 1 || +match[2] > 240) return;
  if (lines.some((line) => !/^[-*•]\s+\S/.test(line) || line.length > 402)) return;
  return {
    objective: match[1].trim(),
    minutes: Number(match[2]),
    steps: lines.map((line) => line.slice(1).trim()),
  };
}

// A single day can invite a question only when the writer explicitly linked the two actions.
function explicit(r: Report, people: Member[], quotes: Map<string, string>) {
  const text = r.text.toLowerCase();
  if (/\b(if|never|not|didn't|didn’t|unrelated|might|hypothetically)\b/i.test(text)) return false;
  const spans = people
    .map((m) => {
      const phrase = (quotes.get(m.leadId ?? '') ?? m.habit).toLowerCase();
      return { start: phrase.length >= 3 ? text.indexOf(phrase) : -1, length: phrase.length };
    })
    .sort((a, b) => a.start - b.start);
  const [a, b] = spans;
  const end = a.start + a.length;
  return (
    a.start >= 0 &&
    b.start > end &&
    b.start - end < 75 &&
    /^[^.!?]*\b(because|then|so I|after|led to|which made me)\b[^.!?]*$/i.test(
      text.slice(end, b.start),
    )
  );
}
export function sharedClues(
  roster: Member[],
  reports: Report[],
  declined: string[] = [],
  receipt?: { id: string; habits: { leadId: string; quote: string }[] },
) {
  const pairs = new Map<string, { people: Member[]; days: Map<string, Report> }>();
  for (const r of reports) {
    if (
      !r.counted ||
      !r.day ||
      r.visitor ||
      r.flagged ||
      !r.evidenceLeads?.length ||
      sensitive(r.text)
    )
      continue;
    const cast = roster.filter(
      (m) => !m.archived && m.leadId && r.evidenceLeads?.includes(m.leadId),
    );
    for (const [i, first] of cast.entries()) {
      for (const second of cast.slice(i + 1)) {
        if (first.kind === 'academy' && second.kind === 'academy') continue;
        const key = [first.id, second.id].sort().join('|');
        if (declined.includes(key)) continue;
        const pair = pairs.get(key) ?? {
          people: first.kind === 'jail' ? [first, second] : [second, first],
          days: new Map<string, Report>(),
        };
        pair.days.set(r.day, r);
        pairs.set(key, pair);
      }
    }
  }
  return [...pairs.entries()]
    .map(([key, p]) => ({ ...p, key }))
    .filter((p) => {
      if (p.days.size >= 2) return true;
      const r = [...p.days.values()][0];
      return explicit(
        r,
        p.people,
        new Map(receipt?.id === r.id ? receipt.habits.map((h) => [h.leadId, h.quote]) : []),
      );
    })
    .sort((a, b) => b.days.size - a.days.size)[0];
}

// Rank locally. Selection and the sharing preview remain the only path into an AI request.
export function relatedRecords(
  items: DraftReference[],
  text: string,
  previous: string,
  activeId?: string,
) {
  if (sensitive(text)) return [];
  const terms = (value: string) =>
    new Set(
      (value.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])
        .filter(
          (w) =>
            !/^(the|and|for|from|with|what|how|just|help|please|want|about|again|today|this|that|can|have|been|should|bean|could|would|when|after|before|was|did|had|not|you|mission|try|time|worked|need|more|make|your|like|but|every|still|feel|really)$/.test(
              w,
            ),
        )
        .map((w) => w.replace(/(ing|s)$/, '')),
    );
  const current = terms(text);
  const prior = terms(previous);
  return items
    .map((item) => {
      const words = terms(item.title + ' ' + item.preview);
      let score = 0;
      for (const w of words) score += current.has(w) ? 4 : prior.has(w) ? 1 : 0;
      if (
        item.kind === 'mission' &&
        item.id === activeId &&
        /\b(mission|timer|finish|step)\b/i.test(text)
      )
        score += 5;
      if (
        item.kind === 'memory' &&
        item.id === 'preference' &&
        /\b(plan|mission|strategy|timer|steps?)\b/i.test(text)
      )
        score += 9;
      // A named person takes priority over a general planning preference.
      if (item.kind === 'suspect' || item.kind === 'recruit') {
        if ([...terms(item.title)].some((word) => current.has(word))) score += 6;
      }
      if (item.kind === 'report' && score < 6) score = 0;
      return { item, score };
    })
    .filter(({ score }) => score >= (current.size ? 4 : 1))
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);
}

// The words that identify a habit. Fillers and times of night vary each time Bean names it.
function habitWords(habit: string) {
  return (habit.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(
      (w) =>
        !/^(a|an|the|my|in|on|at|to|of|for|until|till|while|and|too|late|night|midnight|\d+|\d*(am|pm))$/.test(
          w,
        ),
    )
    .map((w) => w.replace(/(?<=\p{L}{3})(ing|ed|es|s|e)$/u, ''));
}

// Bean rewords habits, so "Scrolling in bed until 1am" is the case "Scrolling in bed".
// Loose matching stays within one department: "Skipping exercise" is not the recruit "Exercise".
// Only for suggestions. Manual creation compares exact names, so nothing blocks a user's choice.
export function onFile(roster: Member[], offer: Pick<ManualCharacter, 'kind' | 'habit'>) {
  const exact = roster.find((m) => m.habit.toLowerCase() === offer.habit.toLowerCase());
  if (exact) return exact;
  const words = habitWords(offer.habit);
  if (!words.length) return;
  return roster.find((m) => {
    if (m.kind !== (offer.kind === 'suspect' ? 'jail' : 'academy')) return false;
    const known = habitWords(m.habit);
    return (
      !!known.length &&
      (known.every((w) => words.includes(w)) || words.every((w) => known.includes(w)))
    );
  });
}

export function strategyRecord(mission: Mission, missions: Mission[]) {
  const rated = missions.filter(
    (m) => m.result && m.memberId === mission.memberId && m.title === mission.title,
  );
  return rated.length > 1
    ? 'Rated helpful ' +
        rated.filter((m) => m.result === 'worked').length +
        ' of ' +
        rated.length +
        ' times'
    : '';
}

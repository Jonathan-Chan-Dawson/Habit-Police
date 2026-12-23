import type { Mission } from './precinct';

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
    return 'Try only the first step for a minute — ' + previous.title.split(/[.!?]/)[0] + '.';
  if (previous?.result === 'didnt')
    return 'Change the setting. Clear a workspace and put one useful item in reach.';
  if (/phone|scroll|distract/i.test(text)) return 'Put your phone out of reach for two minutes.';
  if (/tired|energy|exhaust/i.test(text))
    return 'Set out one thing you’ll need when you have more energy.';
  return tip || 'Write down the smallest action you could take in two minutes.';
}

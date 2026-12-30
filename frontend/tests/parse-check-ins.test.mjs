import assert from 'node:assert/strict';
import test from 'node:test';
import { basic, journalSchema } from '../src/features/agenda/model.ts';
import { parseCheckIns } from '../src/features/hq/parse-check-ins.ts';
import { createDemo, scrollfather } from '../src/services/demo.ts';

const demo = (await createDemo().load()).members;
const day = '2026-12-29';
const yesterday = '2026-12-28';
const roster = [
  ...demo, scrollfather,
  { id: 'water', kind: 'academy', habit: 'Drink water' },
  { id: 'push', kind: 'academy', habit: 'Pushups' },
  { id: 'piano', kind: 'academy', habit: 'Practice piano' },
  { id: 'calm', kind: 'academy', habit: 'Meditate' },
  { id: 'nails', kind: 'jail', habit: 'Nail biting' },
];
const goals = {
  books: { ...basic, unit: 'Pages', target: 10 },
  focus: { ...basic, unit: 'Minutes', target: 20 },
  water: { ...basic, unit: 'Glasses', target: 8 },
  push: { ...basic, unit: 'Count', target: 20 },
};
const journal = journalSchema.parse({
  goals,
  entries: { [day]: {
    books: { goal: goals.books, amount: 6 },
    focus: { goal: goals.focus, amount: 15 },
  } },
});
const parse = (text, people = roster, data = journal) => parseCheckIns(text, day, people, data);

test('mixed check-ins propose daily totals, preserve check-only goals and require real habits', () => {
  const snapshot = structuredClone(journal);
  const message = 'I read four more pages, practiced guitar for 15 minutes and resisted scrolling.';
  const drafts = parse(message);
  assert.deepEqual(drafts, [
    { id: 'books', day, before: 6, amount: 10, increment: 4 },
    { id: 'riff', day, before: 0, amount: 1, detail: '15 minutes · Only a check-off will be saved.' },
    { id: 'scroll', day, before: 0, amount: 0, note: 'Close call' },
  ]);
  assert.deepEqual(parse(message.replace('practiced', 'played'), demo), drafts.slice(0, 2));
  assert.deepEqual(journal, snapshot);
});

test('every unclear duration with existing time asks for a decision, retaining the saved total', () => {
  for (const increment of [5, 15, 25]) {
    const [time, pages] = parse('I studied for ' + increment + ' minutes and read four more pages.');
    assert.equal(time.id, 'focus');
    assert.equal(time.ambiguous, true);
    assert.equal(time.before, 15);
    assert.equal(time.amount, 15);
    assert.equal(time.increment, increment);
    assert.equal(pages.amount, 10);
  }
  assert.equal(parse('I read six pages')[0].ambiguous, true);
  assert.deepEqual(parse('I studied for 25 minutes in total'), [{ id: 'focus', day, before: 15, amount: 25 }]);
  assert.deepEqual(parse('I studied another 15 minutes'), [{ id: 'focus', day, before: 15, amount: 30, increment: 15 }]);
});

test('corrections replace the total, including a deliberately corrected zero', () => {
  const data = journalSchema.parse({ goals, entries: { [day]: { books: { goal: goals.books, amount: 10 } } } });
  for (const text of ['Wait, I only read six pages today. I marked ten by mistake.', 'Set reading to six pages', 'I actually read six pages, not ten.', 'I read six pages not ten']) {
    assert.deepEqual(parse(text, roster, data), [{ id: 'books', day, before: 10, amount: 6 }]);
  }
  assert.equal(parse('Set reading to zero pages')[0].amount, 0);
  assert.deepEqual(parse('I read zero pages'), []);
});

test('check-offs and daily notes stay idempotent and repeated mentions yield one draft per day', () => {
  const data = journalSchema.parse({ entries: { [day]: {
    riff: { goal: basic, amount: 1 },
    scroll: { goal: basic, amount: 0, note: 'Avoided' },
  } } });
  const [guitar, scroll] = parse('I played guitar, played guitar for 15 more minutes and avoided scrolling', roster, data);
  assert.equal(guitar.amount, guitar.before);
  assert.equal(guitar.increment, undefined);
  assert.deepEqual(scroll, { id: 'scroll', day, before: 0, amount: 0, note: 'Avoided' });
  assert.deepEqual(parse('I read four pages then read five more pages'), [
    { id: 'books', day, before: 6, amount: 9, increment: 5 },
  ]);
  assert.deepEqual(parse('I resisted scrolling but I scrolled and resisted scrolling'), [
    { id: 'scroll', day, before: 0, amount: 0, note: 'It happened' },
  ]);
});

test('jail statuses follow what the person actually reports', () => {
  for (const [message, id, note] of [
    ['I resisted the urge to scroll', 'scroll', 'Close call'],
    ['I had a close call with scrolling', 'scroll', 'Close call'],
    ['I fought off procrastination', 'later', 'Close call'],
    ['I didn’t scroll', 'scroll', 'Avoided'],
    ['I avoided daydreaming', 'cloud', 'Avoided'],
    ['I did not bite my nails', 'nails', 'Avoided'],
    ['I procrastinated', 'later', 'It happened'],
    ['I overslept', 'snooze', 'It happened'],
    ['I stayed up late', 'midnight', 'It happened'],
    ['I bought something on impulse', 'cart', 'It happened'],
  ]) assert.deepEqual(parse(message), [{ id, day, before: 0, amount: 0, note }], message);
});

test('demo aliases, names and custom habits work without inventing a goal', () => {
  for (const [message, id, amount] of [
    ['I went for a morning walk', 'fresh', 1],
    ['I worked out', 'strong', 1],
    ['I cleaned my desk', 'tidy', 1],
    ['Log Officer Riff', 'riff', 1],
    ['I drank four glasses of water', 'water', 4],
    ['I did ten pushups', 'push', 10],
    ['I practiced piano', 'piano', 1],
    ['I meditated', 'calm', 1],
  ]) assert.deepEqual(parse(message), [{ id, day, before: 0, amount }], message);
});

test('ambiguous matches offer only real active choices and no selected member', () => {
  const more = { id: 'novel', kind: 'academy', habit: 'Reading novels' };
  const archived = { ...more, id: 'old', archived: true };
  const choices = parse('I read eight pages', [...roster, more, archived]);
  assert.equal(choices.length, 1);
  assert.equal(choices[0].id, '');
  assert.deepEqual(choices[0].candidates, ['books', 'novel']);
  assert.equal(parse('I read eight pages', [...roster, archived])[0].id, 'books');
  assert.deepEqual(parse('I read eight pages', [archived]), []);
  assert.deepEqual(parse('I resisted scrolling', demo), []);
});

test('date phrases refer to the supplied local day, with no wall-clock dependency', () => {
  for (const [phrase, date] of [
    ['today', day], ['yesterday', yesterday], ['on Monday', yesterday], ['this Monday', yesterday],
    ['last Tuesday', '2026-12-22'], ['two days ago', '2026-12-27'], ['last night', yesterday],
    ['on 2026-12-23', '2026-12-23'], ['on Dec 24th', '2026-12-24'], ['on December 26, 2025', '2025-12-26'],
  ]) assert.equal(parse('I practiced guitar ' + phrase)[0]?.day, date, phrase);
  assert.equal(parseCheckIns('I walked yesterday', '2027-01-01', roster, journal)[0].day, '2026-12-31');
  assert.deepEqual(parse('Yesterday I practiced guitar and walked. I practiced guitar today.').map(d => d.day),
    [yesterday, yesterday, day]);
  assert.deepEqual(parse('I read 7 pages on December 26, 2026 and avoided daydreaming yesterday').map(d => d.day),
    ['2026-12-26', yesterday]);
});

test('past check-ins use that day’s saved goal and history', () => {
  const data = journalSchema.parse({ goals, entries: { [yesterday]: { books: { goal: goals.focus, amount: 5 } } } });
  assert.deepEqual(parse('I read for ten more minutes yesterday', roster, data), [
    { id: 'books', day: yesterday, before: 5, amount: 15, increment: 10 },
  ]);
  assert.deepEqual(parse('I read four more pages yesterday', roster, data), []);
});

test('time phrases convert to whole minutes and never start timers', () => {
  assert.deepEqual(parse('I spent 15 minutes studying yesterday'), parse('I studied for 15 minutes yesterday'));
  assert.deepEqual(parse('I spent 15 minutes on guitar'), parse('I played guitar for 15 minutes'));
  for (const [time, amount] of [
    ['twenty-five minutes', 25], ['half an hour', 30], ['an hour', 60],
    ['one hour and twenty minutes', 80], ['an hour and a half', 90], ['2 hrs', 120],
  ]) assert.deepEqual(parse('I studied for ' + time + ' yesterday'), [
    { id: 'focus', day: yesterday, before: 0, amount },
  ], time);
});

test('venting, hopes, future intentions, questions and negated completions stay in chat', () => {
  for (const message of [
    'I want to read 10 pages and play guitar', 'I will practice guitar', 'I’m going to exercise',
    'Remind me to study for 15 minutes', 'I might have scrolled', 'If I scrolled', 'I forgot to exercise',
    'I had a bad day and felt like scrolling', 'I was tempted to scroll', 'I hate that I scrolled',
    'I struggled with scrolling', 'I was thinking about playing guitar', 'I watched a video about reading',
    'I didn’t read 4 pages', 'I couldn’t resist scrolling', 'I failed to resist scrolling', 'I almost scrolled',
    'I scrolled 0 minutes', 'I intended to study and read 4 pages', 'I tried to study and read 4 pages',
    'I forgot to study and read 4 pages', 'I did not walk and read 4 pages', 'I failed to study and read 4 pages',
    'Can you tell me if I read 6 pages?', 'I studied for 15 minutes?', 'My friend said I scrolled',
    'I scrolled and I want to hurt myself', 'I played the violin', 'Create a task to read 10 pages',
  ]) assert.deepEqual(parse(message), [], message);
});

test('unknown dates, future dates, ambiguous ranges and invalid days do not fall back to today', () => {
  for (const when of [
    'tomorrow', 'next Tuesday', 'this Friday', 'last week', 'a few days ago', 'yesterday or today',
    'on 12/27/26', 'on 2026-02-30', 'on 2026-12-30', 'on Dec 31', 'in January', 'on 2026-14-01',
  ]) assert.deepEqual(parse('I played guitar ' + when), [], when);
  assert.deepEqual(parseCheckIns('I played guitar', '2026-02-31', roster, journal), []);
});

test('missing measures, mismatched units, ranges and unsafe amounts cannot silently become target totals', () => {
  for (const message of [
    'I studied', 'I read', 'I read for 10 minutes', 'I studied 20 pages', 'I read 5 to 8 pages',
    'I read -2 pages', 'I read 100000 pages', 'I read 99999 more pages', 'I read 4 pages in 15 minutes',
  ]) assert.deepEqual(parse(message), [], message);
});

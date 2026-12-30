import test from 'node:test';
import assert from 'node:assert/strict';
import { tapStage, crownAt } from '../src/features/hq/tap-levels.ts';
import { hotlineProgress, ranks } from '../src/features/hq/hotline-ranks.ts';

test('the hotline counts a date once across chat, partial progress and honest check-ins', () => {
  const journal = { entries: {
    '2026-12-26': { empty: { amount: 0, checked: [] } },
    '2026-12-27': { study: { amount: 5 }, a: { note: 'Close call' } },
    '2026-12-28': { b: { note: 'It happened' } },
    '2026-12-30': { future: { amount: 1 } },
  } };
  const chats = ['2026-12-27','2026-12-27'];
  assert.deepEqual(hotlineProgress(journal, chats, '2026-12-29'), {level: 1, remaining: 1});
  assert.deepEqual(hotlineProgress(journal, [...chats, '2026-12-29'], '2026-12-29'), {level: 2, remaining: 4});
});

test('all six costume changes are reachable and corrections keep earned outfits', () => {
  const dates = Array.from({length: 60}, (_,i) => new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10));
  assert.equal(ranks.length, 7);
  ranks.forEach(({days}, level) => {
    const progress = hotlineProgress({entries:{}}, dates.slice(0, days), '2026-12-29');
    assert.equal(progress.level, level);
    assert.equal(hotlineProgress({entries:{}}, [], '2026-12-29', level).level, level);
  });
});

test('each group of ten taps earns one audible level and the crown only happens once', () => {
  const milestones = [];
  for (let count = 1; count <= 120; count++) {
    const { sound, level, face } = tapStage(count);
    assert.equal(level, Math.min(10, Math.floor(count / 10)));
    if (count >= 10 && sound) {
      assert.ok(!['tick', 'reply', 'bean'].includes(sound));
      milestones.push(count);
    }
    if (count >= 100) assert.equal(face, 'crown');
  }
  assert.deepEqual(milestones, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  assert.equal(crownAt, 100);
  assert.equal(tapStage(0).face, undefined);
});

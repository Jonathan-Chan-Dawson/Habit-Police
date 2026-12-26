import test from 'node:test';
import assert from 'node:assert/strict';
import { tapStage, crownAt } from '../src/features/hq/tap-levels.ts';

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

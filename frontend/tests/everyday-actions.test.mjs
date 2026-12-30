import assert from 'node:assert/strict';
import test from 'node:test';
import { checkInCue, checkInLabels, dailyAmount, practiceIncrement, resistedLine, slipLabels } from '../src/features/characters/everyday-actions.ts';

test('amount buttons keep exact totals, including over-target entries', () => {
  assert.equal(dailyAmount(basic, 1), undefined);
  assert.equal(dailyAmount({ ...basic, unit: 'Minutes', target: 15 }, 0), '0/15 min');
  assert.equal(dailyAmount({ ...basic, unit: 'Pages', target: 10 }, 4), '4/10 pages');
  assert.equal(dailyAmount({ ...basic, unit: 'Count', target: 3 }, 5), '5/3');
});

test('only recognized habits get short suspect lines', () => {
  assert.match(resistedLine('Impulse buying'), /cart/);
  assert.match(resistedLine('Oversleeping'), /snooze/);
  assert.equal(resistedLine('My personal habit'), undefined);
});
import { basic, maxAmount } from '../src/features/agenda/model.ts';

test('personalized Jail wording keeps the avoided, resisted and incident order', () => {
  assert.deepEqual(checkInLabels('Late-night scrolling'), ['Avoided', 'Resisted', 'I scrolled']);
  assert.deepEqual(checkInLabels('Impulse buying'), ['Avoided', 'Resisted', 'I bought it']);
  assert.deepEqual(checkInLabels('Procrastination'), ['Avoided', 'Resisted', 'I delayed']);
  assert.deepEqual(checkInLabels('Another habit'), ['Avoided', 'Resisted', 'I slipped']);
});

test('custom wording uses only short approved labels and cannot overwrite known phrases', () => {
  assert.deepEqual(checkInLabels('Email', 'I checked'), ['Avoided', 'Resisted', 'I checked']);
  assert.deepEqual(checkInLabels('Scrolling', 'I bought it'), checkInLabels('Scrolling'));
  assert.deepEqual(checkInLabels('Gaming', 'Invalid label'), checkInLabels('Gaming'));
  assert(slipLabels.every(label => label.length <= 12));
});

test('one tap adds one real unit to current progress, even beyond the target', () => {
  for (const [unit, label] of [['Pages', '+1 page'], ['Minutes', '+1 min'], ['Count', '+1'], ['Glasses', '+1 glass']]) {
    const goal = { ...basic, unit, target: 10, minimum: 3 };
    assert.deepEqual(practiceIncrement(goal, 5), { label, total: 6 });
    assert.equal(practiceIncrement(goal, 0).total, 1);
    assert.equal(practiceIncrement(goal, 10).total, 11);
    assert.equal(practiceIncrement(goal, maxAmount), undefined);
  }
  assert.equal(practiceIncrement(basic, 0), undefined);
});

test('Avoided plays the badge cue and Resisted plays the success cue', () => {
  assert.equal(checkInCue('Avoided'), 'badge');
  assert.equal(checkInCue('Close call'), 'worked');
  assert.equal(checkInCue(null), 'tick');
  assert.equal(checkInCue('It happened'), 'tick');
});

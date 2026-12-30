import test from 'node:test';
import assert from 'node:assert/strict';
import { groupDay, itemGroup, itemKey } from '../src/features/agenda/groups.ts';
import { dailyList, dailyProgress, dayStats, startedProgress } from '../src/features/agenda/schedule.ts';
import { basic } from '../src/features/agenda/model.ts';

const task = { item: { id: 'task', block: 'Morning', time: '', goal: basic } };
const habit = { item: { id: 'read', block: 'Anytime', goal: basic }, member: { kind: 'academy' } };
const mission = { id: 'read', active: true };
const rows = dailyList([task, habit], [mission]);
const labels = {
  'row:task': { commitment: 'Must do', area: 'Errands' },
  'mission:read': { time: 'Tonight', commitment: 'If there’s time' },
};

test('one dated list can be grouped five ways without changing items or duplicating rows', () => {
  for (const [mode, expected] of Object.entries({
    time: ['Before noon', 'Anytime', 'Tonight'],
    type: ['Tasks & routines', 'Habits', 'Missions'],
    commitment: ['Must do', 'Planned', 'If there’s time'],
    area: ['Errands', 'Unassigned'],
    list: [''],
  })) {
    const { sections } = groupDay(rows, mode, labels);
    assert.deepEqual(sections.map(s => s.label), expected);
    assert.deepEqual(sections.flatMap(s => s.items.map(itemKey)), rows.map(itemKey));
  }
  for (const [time, expected] of [['11:59', 'Before noon'], ['12:00', 'Afternoon'], ['16:59', 'Afternoon'], ['17:00', 'Tonight']]) {
    assert.equal(itemGroup({ ...rows[0], time }, 'time', labels), expected);
  }
});

test('finished check-ins, rests and missions collapse independently of wins and the active dropdown', () => {
  const notes = ['Close call', 'It happened', 'Rest', 'Small step'];
  const list = dailyList(notes.map(note => ({
    item: { id: note, block: 'Anytime', goal: basic }, member: { kind: note === 'Small step' ? 'academy' : 'jail' },
    entry: { goal: basic, amount: 0, note },
  })), [{ ...mission, active: false }]);
  const held = groupDay(list, 'list', {}, { key: 'row:Close call', wasFinished: false });
  assert.equal(held.checked.length, 3);
  const result = groupDay(list, 'list', {});
  assert.deepEqual(result.checked.map(itemKey), ['row:Close call', 'row:It happened', 'row:Rest', 'mission:read']);
  assert.deepEqual(result.sections[0].items.map(itemKey), ['row:Small step']);
  list[0].row.entry = undefined;
  assert.equal(groupDay(list, 'list', {}).checked.length, 3);
});

test('correcting a completed habit keeps it in place until its tray closes, then restores the scheduled group', () => {
  const upcoming = { ...habit, member: { kind: 'academy', id: 'read' } };
  const list = dailyList([upcoming], [], { 'habit:read': '13:30' });
  const key = itemKey(list[0]);
  const beforeClose = groupDay(list, 'time', {}, { key, wasFinished: true });
  assert.deepEqual(beforeClose.checked.map(itemKey), [key]);
  assert.deepEqual(beforeClose.sections, []);
  const afterClose = groupDay(list, 'time', {});
  assert.deepEqual(afterClose.checked, []);
  assert.equal(afterClose.sections[0].label, 'Afternoon');
  assert.equal(afterClose.sections[0].items[0].time, '13:30');
});

test('Today shortcut counts the same checks, missions, incidents and rest as the list', () => {
  const status = note => ({ ...habit, entry: { goal: basic, amount: 0, note } });
  const rest = status('Rest');
  const jail = { ...status('Close call'), member: { kind: 'jail' } };
  assert.equal(dailyProgress([], []).label, '');
  assert.equal(dailyProgress([rest], []).label, 'All skipped');
  assert.equal(dailyProgress([task, rest, jail], []).label, '1 of 2 done');
  const rows = [task, rest, { ...jail, filed: true }];
  assert.deepEqual(dailyProgress(rows, [{ ...mission, active: false }]), {
    total: 4, done: 1, rest: 1, logged: 2, label: '2 of 3 logged',
  });
});

test('partial practice stays open and an incident counts as a log without earning a win', () => {
  const pages = { ...basic, unit: 'Pages', target: 10 };
  const partial = { ...habit, entry: { goal: pages, amount: 4 } };
  const small = { ...task, entry: { goal: basic, amount: 0, note: 'Small step' } };
  const check = note => ({ member: { kind: 'jail' }, item: { goal: basic }, entry: { goal: basic, amount: 0, note } });
  const list = [partial, small, check('Avoided'), check('Close call'), check('It happened')];
  assert.deepEqual(startedProgress(list, []), [0.4, null]);
  assert.deepEqual(dayStats(list, []), { done: 2, started: 2, incidents: 1, rest: 0, total: 5 });
  assert.deepEqual(dailyProgress(list, []), {
    total: 5, done: 2, logged: 3, rest: 0, label: '3 of 5 logged',
  });
  const corrected = dailyProgress([...list.slice(0, 4), check('Close call')], []);
  assert.equal(corrected.done, 3);
  assert.equal(corrected.logged, 3);
});

test('started slots follow progress, clear on corrections and exclude wins, incidents and rest', () => {
  const goal = { ...basic, unit: 'Minutes', target: 20, minimum: 5 };
  const practice = amount => ({ ...habit, entry: { goal, amount } });
  const routine = { item: { ...task.item, steps: ['A', 'B', 'C'] }, entry: { goal: basic, amount: 0, checked: [1, 2] } };
  const skipped = { ...habit, entry: { goal, amount: 0, note: 'Rest' } };
  const filed = { ...habit, member: { kind: 'jail' }, filed: true, entry: { goal: basic, amount: 0, note: 'Avoided' } };
  const active = { ...mission, startedAt: '2026-12-29T10:30:00Z' };
  assert.deepEqual(startedProgress([task, routine, practice(2), practice(5), practice(20), skipped, filed],
    [mission, active, { ...active, active: false }]), [2 / 3, 0.1, null]);
  assert.deepEqual(startedProgress([practice(0), { ...routine, entry: undefined }], []), []);
});

test('a finishing row stays in its group until the motion ends, without changing saved totals', () => {
  const first = { ...task, entry: { goal: basic, amount: 1 } };
  const second = { ...habit, entry: { goal: basic, amount: 1 } };
  const list = dailyList([first, second], []);
  const moving = new Set(['row:task', 'row:read']);
  const held = groupDay(list, 'time', {}, undefined, moving);
  assert.deepEqual(held.sections.flatMap(s => s.items.map(itemKey)), ['row:task', 'row:read']);
  assert.equal(held.checked.length, 0);
  assert.equal(dailyProgress([first, second], []).done, 2);
  moving.delete('row:task');
  const halfway = groupDay(list, 'time', {}, undefined, moving);
  assert.deepEqual(halfway.checked.map(itemKey), ['row:task']);
  assert.deepEqual(groupDay(list, 'time', {}).checked.map(itemKey), ['row:task', 'row:read']);
});

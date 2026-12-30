import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTasks, taskSuggestions, duplicateTask } from '../src/features/agenda/parse-tasks.ts';
import { routineSchema, routinesOn, saveRoutine } from '../src/features/agenda/routines.ts';
import { basic, journalSchema } from '../src/features/agenda/model.ts';

const day = '2026-12-29';

test('a shared date spans the tasks in a sentence and only an explicit reminder requests an alert', () => {
  const tasks = parseTasks('Tomorrow I need to study chemistry at 4 and return the library book by noon. Remind me to submit my essay Friday at 9 am.', day);
  assert.deepEqual(tasks.map(t => [t.title, t.start, t.time, t.reminder]), [
    ['Study chemistry', '2026-12-30', '16:00', false],
    ['Return the library book', '2026-12-30', '12:00', false],
    ['Submit my essay', '2027-01-01', '09:00', true],
  ]);
  assert.ok(tasks.every(t => routineSchema.safeParse(t).success && t.once));
  assert.equal(new Set(tasks.map(t => t.id)).size, 3);
  const routines = tasks.reduce((data, task) => saveRoutine(data, task, day), {});
  const journal = journalSchema.parse({});
  assert.equal(routinesOn(routines, journal, '2026-12-30').length, 2);
  assert.equal(routinesOn(routines, journal, '2027-01-01').length, 1);
});

test('a recurring task stays a task, and reminder requests leave an unspecified time blank', () => {
  const tasks = parseTasks('Take out recycling every Thursday and remind me to read every night.', day);
  assert.deepEqual(tasks.map(t => [t.title, t.once, t.days, t.block, t.time, t.reminder]), [
    ['Take out recycling', false, [4], 'Anytime', '', false],
    ['Read', false, [], 'Evening', '', true],
  ]);
  const [routine] = parseTasks('Make an evening routine with packing my bag, reading ten pages and setting my alarm.', day);
  assert.deepEqual(routine.steps, ['Packing my bag', 'Reading ten pages', 'Setting my alarm']);
  assert.equal(routine.once, false);
  assert.equal(routine.block, 'Evening');
  assert.deepEqual(routine.goal, basic);
});

test('local reminder times, dates across years and selected weekdays are preserved', () => {
  const cases = [
    ['Remind me tomorrow at 7pm to call mom', 'Call mom', '2026-12-30', '19:00', []],
    ['Add laundry on January 3rd at 12 am', 'Laundry', '2027-01-03', '00:00', []],
    ['Schedule car service on 2027-01-21 at 14:30', 'Car service', '2027-01-21', '14:30', []],
    ['Add study for 20 minutes every Monday and Wednesday', 'Study for 20 minutes', day, '', [1, 3]],
    ['Remind me to stretch every weekday at 9:15 am', 'Stretch', day, '09:15', [1, 2, 3, 4, 5]],
    ['Add call dad in 3 days at noon', 'Call dad', '2027-01-01', '12:00', []],
  ];
  for (const [text, ...expected] of cases) {
    const [task] = parseTasks(text, day);
    assert.ok(task, text);
    assert.deepEqual([task.title, task.start, task.time, task.days], expected, text);
    assert.deepEqual(task.goal, basic);
  }
});

test('ordinary check-ins, tentative language and unsupported dates never make a draft', () => {
  for (const text of ['I read 10 pages today', 'read 10 pages today', 'I stayed up late last night',
    'How should I plan tomorrow?', 'I need to vent', 'I want to get better', 'Add 5 minutes to Reading',
    'I might go tomorrow', 'Should I read every day?', 'Can you help me study?',
    'Add a task on 2027-02-30', 'Remind me to stretch at 35:00', 'Add laundry every other week',
    'Add groceries today and pay rent yesterday', 'I checked in today', 'Add a habit called Running',
    'Remind me to call in 5 minutes']) {
    assert.deepEqual(parseTasks(text, day), [], text);
  }
});

test('Today leaves plain names alone and understands pasted tasks and unsplit noun phrases', () => {
  assert.deepEqual(taskSuggestions('Buy bread and butter', day), []);
  assert.deepEqual(taskSuggestions('Laundry', day), []);
  assert.equal(taskSuggestions('Laundry tomorrow', day)[0].start, '2026-12-30');
  assert.deepEqual(taskSuggestions('Pay rent\nBuy bread and butter\nPick up Sam', day).map(t => t.title),
    ['Pay rent', 'Buy bread and butter', 'Pick up Sam']);
  assert.deepEqual(parseTasks('Tasks:\n- Do laundry\n- Call Mom', day).map(t => t.title), ['Do laundry', 'Call Mom']);
});

test('identical tasks and same-day occurrences are duplicates, distinct times and dates are allowed', () => {
  const [task] = parseTasks('Add call Sam at 9 am', day);
  assert.equal(duplicateTask(task, { ...task, title: 'CALL  SAM', id: 'existing' }), true);
  assert.equal(duplicateTask(task, { ...task, time: '17:30' }), false);
  assert.equal(duplicateTask(task, { ...task, start: '2027-01-01' }), false);
  assert.equal(duplicateTask(task, { ...task, once: false, days: [2] }), true);
  assert.equal(duplicateTask(task, { ...task, once: false, days: [1] }), false);
});

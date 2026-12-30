import test from 'node:test';
import assert from 'node:assert/strict';
import { caseNotice, practiceRank } from '../src/features/characters/case-notice.ts';

const caseFile = { kind: 'jail', id: 'cloud', stage: 'Contained', name: 'Cloudhead' };
const recruit = { kind: 'academy', source: 'server', id: 'read', rank: 'Corporal' };
const prior = { roster: [caseFile, recruit], transitions: [] };
const escaped = { event: 'jailbreak', member: { ...caseFile, stage: 'Jailbreak' } };
const closed = { event: 'closed', member: { ...caseFile, stage: 'Closed' } };
const promoted = { event: 'rank_up', member: recruit };

test('only a counted promotion for this practice replaces the full report with an inline rank', () => {
  const receipt = { updates: [promoted] };
  assert.equal(practiceRank(receipt, recruit.id), 'Corporal');
  assert.equal(practiceRank(receipt, 'other'), undefined);
  for (const changes of [{ flagged: true }, { counted: false }, { updates: [] }, { updates: [promoted, closed] }]) {
    assert.equal(practiceRank({ ...receipt, ...changes }, recruit.id), undefined);
  }
});

test('one featured update per new counted receipt without replay on refresh', () => {
  const receipt = { id: '1', updates: [promoted, escaped] };
  const reported = { ...prior, reply: receipt };
  assert.deepEqual(caseNotice(prior, reported, true), escaped);
  assert.equal(caseNotice(reported, structuredClone(reported), true), undefined);
  for (const changes of [{ counted: false }, { flagged: true }, { updates: [{ ...closed, event: 'contained' }] }]) {
    assert.equal(caseNotice(prior, { ...prior, reply: { ...receipt, ...changes } }, true), undefined);
  }
  assert.equal(caseNotice(prior, { ...prior, reply: { id: '2', updates: [promoted] } }, true), undefined);
  assert.deepEqual(caseNotice(prior, { ...prior, reply: { id: '3', updates: [promoted, closed] } }, true), closed);
  const mission = { ...reported, outcome: { id: 'm', updates: [promoted] } };
  assert.equal(caseNotice(reported, mission, true), undefined);
  assert.equal(caseNotice(mission, structuredClone(mission), true), undefined);
});

test('demo notices require the new event, never an existing state or an undo', () => {
  const opened = { roster: [escaped.member], transitions: [{ stage: 'Jailbreak', memberId: caseFile.id }] };
  assert.deepEqual(caseNotice(prior, opened, false), escaped);
  assert.equal(caseNotice(prior, opened, true), undefined);
  assert.equal(caseNotice(opened, structuredClone(opened), false), undefined);
  assert.equal(caseNotice(opened, prior, false), undefined);
  const won = { ...prior, roster: [closed.member], outcome: { id: 'm', memberId: caseFile.id, result: 'worked' } };
  assert.deepEqual(caseNotice(prior, won, false), closed);
  assert.equal(caseNotice({ ...prior, roster: [closed.member] }, won, false), undefined);
  assert.equal(caseNotice(prior, { ...won, outcome: undefined }, false), undefined);
});

test('demo levels and ranks stay inline', () => {
  const demo = { ...prior, roster: [{ ...recruit, source: 'demo' }] };
  const promotion = { id: 'read', rank: 'Private', level: 3, promoted: false };
  assert.equal(caseNotice(demo, { ...demo, promotion }, false), undefined);
  const earned = { ...demo, promotion: { ...promotion, promoted: true } };
  assert.equal(caseNotice(demo, earned, false), undefined);
  assert.equal(caseNotice(earned, { ...earned }, false), undefined);
  assert.equal(caseNotice(demo, earned, true), undefined);
});

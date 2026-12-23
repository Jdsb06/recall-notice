import test from 'node:test';
import assert from 'node:assert/strict';
import { read, workList, trail, grounds, preview, sawSince } from '../public/ledger.js';

const fact = (id, from = []) => ({ kind: 'fact', id, by: 'a', text: id, from });
const decision = (id, restsOn, extra = {}) => ({ kind: 'decision', id, by: 'a', text: id, restsOn, saw: [], ...extra });
const recall = (target) => ({ kind: 'recall', target, by: 'a', reason: 'wrong' });
const keep = (target) => ({ kind: 'keep', target, by: 'a', why: 'fine' });
const statuses = (events) => Object.fromEntries(read(events).order.map((i) => [i.id, i.status]));

const chain = [fact('f'), fact('g'), decision('d1', ['f']), decision('d2', ['d1']), decision('d3', ['g'])];

test('a recall reaches every decision down the chain and no others', () => {
  assert.deepEqual(statuses([...chain, recall('f')]),
    { f: 'recalled', g: 'stands', d1: 'redo', d2: 'redo', d3: 'stands' });
});

test('a decision that only saw the fact is marked for checking', () => {
  const events = [fact('f'), fact('g'), decision('d', ['g'], { saw: ['f'] }), recall('f')];
  assert.equal(statuses(events).d, 'check');
  assert.equal(statuses([...events, keep('d')]).d, 'stands');
});

test('resting on a recalled fact outranks having seen another', () => {
  const events = [fact('f'), fact('g'), decision('d', ['g'], { saw: ['f'] }), recall('f'), recall('g')];
  assert.equal(statuses(events).d, 'redo');
});

test('replacing a decision leaves the ones above it to redo until they are replaced too', () => {
  const events = [...chain, recall('f'), decision('e1', ['g'], { replaces: 'd1' })];
  assert.equal(statuses(events).d1, 'replaced');
  assert.equal(statuses(events).d2, 'redo');
  assert.equal(statuses([...events, decision('e2', ['e1'], { replaces: 'd2' })]).d2, 'replaced');
});

test('a changed decision reaches those above it with no recall at all', () => {
  assert.equal(statuses([...chain, decision('e1', ['g'], { replaces: 'd1' })]).d2, 'redo');
});

test('keeping settles the past, not the next recall', () => {
  const events = [fact('f'), fact('g'), decision('d', ['f', 'g']), recall('f'), keep('d')];
  assert.equal(statuses(events).d, 'stands');
  assert.equal(statuses([...events, recall('g')]).d, 'redo');
});

test('keeping a decision also settles the ones above it', () => {
  const events = [...chain, recall('f'), keep('d1')];
  assert.equal(statuses(events).d2, 'stands');
});

test('a recall reaches through facts worked out from the wrong one', () => {
  const events = [fact('f'), fact('h', ['f']), decision('d', ['h']), recall('f')];
  assert.deepEqual(statuses(events), { f: 'recalled', h: 'redo', d: 'redo' });
});

test('the work list never puts a decision before one it rests on, and carried-out ones lead', () => {
  const events = [fact('f'), decision('a', ['f']), decision('b', ['f'], { done: 'sent' }),
    decision('c', ['a'], { done: 'sent' }), recall('f')];
  assert.deepEqual(workList(read(events)).redo.map((i) => i.id), ['b', 'a', 'c']);
});

test('trail runs from a decision to the recalled fact', () => {
  assert.deepEqual(trail(read([...chain, recall('f')]), 'd2').map((i) => i.id), ['d2', 'd1', 'f']);
});

test('grounds lists a shared fact once', () => {
  const events = [fact('f'), decision('a', ['f']), decision('b', ['f']), decision('c', ['a', 'b'])];
  assert.deepEqual(grounds(read(events), 'c').map((i) => i.id), ['a', 'b', 'f']);
});

test('preview changes nothing and leaves out what an earlier recall already reached', () => {
  const events = [...chain, recall('f')];
  assert.deepEqual(preview(events, 'g'), { redo: ['d3'], check: [] });
  assert.equal(events.length, 6);
});

test('sawSince starts again after each decision and ignores other agents', () => {
  const search = (by, ids) => ({ kind: 'search', by, query: '', ids });
  const events = [search('a', ['x']), decision('d', ['x']), search('a', ['y']), search('b', ['z']), search('a', ['y', 'w'])];
  assert.deepEqual(sawSince(events, 'a').sort(), ['w', 'y']);
});

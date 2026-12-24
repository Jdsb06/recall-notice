import test from 'node:test';
import assert from 'node:assert/strict';
import { read } from '../public/ledger.js';
import { story, standing } from '../public/story.js';

const events = [
  { kind: 'fact', id: 'f', by: 'buying', text: 'No nuts.', source: 'the March sheet', from: [] },
  { kind: 'fact', id: 'g', by: 'buying', text: 'It is cheap.', from: [] },
  { kind: 'decision', id: 'd1', by: 'labels', text: 'Label it.', why: 'None in it', restsOn: ['f'], saw: [], done: '60 printed' },
  { kind: 'decision', id: 'd2', by: 'van', text: 'Send it.', why: 'It is labelled.', restsOn: ['d1'], saw: [] },
  { kind: 'recall', target: 'f', by: 'buying', reason: 'Cashew.' },
  { kind: 'keep', target: 'd1', by: 'labels', why: 'Already relabelled.' },
].map((event, i) => ({ ...event, time: `t${i}` }));

test('a story runs from the first source to the decision, then the recall', () => {
  const steps = story(events, read(events), 'd2');
  assert.deepEqual(steps.map((s) => [s.kind, s.id, s.time]),
    [['fact', 'f', 't0'], ['decision', 'd1', 't2'], ['decision', 'd2', 't3'], ['recall', 'f', 't4']]);
  assert.equal(steps[0].text, 'Buying noted a fact from the March sheet: “No nuts.”');
  assert.equal(steps[1].text, 'Labels decided: “Label it.” None in it. Carried out: 60 printed.');
});

test('a story ends with how the decision was settled', () => {
  assert.equal(story(events, read(events), 'd1').at(-1).text, 'Labels looked at it again and kept it. Already relabelled.');
  const replaced = [...events, { kind: 'decision', id: 'd3', by: 'van', text: 'Hold it.', why: 'Wait.', restsOn: ['g'], saw: [], replaces: 'd2', time: 't6' }];
  assert.equal(story(replaced, read(replaced), 'd2').at(-1).kind, 'replace');
  assert.equal(standing(read(replaced).items.get('d2')), 'It has been replaced.');
});

test('a story leaves out facts the decision does not rest on', () => {
  assert.ok(!story(events, read(events), 'd2').some((s) => s.id === 'g'));
});

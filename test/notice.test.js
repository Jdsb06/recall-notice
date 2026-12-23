import test from 'node:test';
import assert from 'node:assert/strict';
import { Notice, Refused } from '../src/notice.js';
import { read } from '../public/ledger.js';
import { FakeMeko } from './fake-meko.js';

async function setUp() {
  const meko = new FakeMeko();
  const notice = new Notice(meko);
  const f = await notice.addFact({ by: 'a', text: 'no nuts' });
  const d = await notice.decide({ by: 'b', text: 'label it', why: 'none in it', restsOn: [f.id] });
  return { meko, notice, f, d };
}

test('a recall lists the decisions it reaches and marks the memory itself', async () => {
  const { meko, notice, f, d } = await setUp();
  const result = await notice.recall({ by: 'a', target: f.id, reason: 'new sheet', replacement: 'has cashew' });
  assert.deepEqual(result.redo.map((i) => i.id), [d.id]);
  assert.match(meko.memories.get(f.id).memory, /^RECALLED.*has cashew/);
});

test('nothing new can rest on a recalled fact, a broken decision or a made-up id', async () => {
  const { notice, f, d } = await setUp();
  await notice.recall({ by: 'a', target: f.id, reason: 'new sheet' });
  const attempt = (id) => notice.decide({ by: 'b', text: 'x', why: 'y', restsOn: [id] });
  await assert.rejects(attempt(f.id), Refused);
  await assert.rejects(attempt(d.id), Refused);
  await assert.rejects(attempt('nope'), Refused);
});

test('a decision has to rest on something', async () => {
  const { notice } = await setUp();
  await assert.rejects(notice.decide({ by: 'b', text: 'x', why: 'y', restsOn: [] }), Refused);
});

test('search leaves out recalled facts and remembers what it returned', async () => {
  const { notice, f, d } = await setUp();
  const g = await notice.addFact({ by: 'a', text: 'price' });
  assert.equal((await notice.search({ by: 'c', query: 'q' })).length, 3);
  const e = await notice.decide({ by: 'c', text: 'order', why: 'cheap', restsOn: [g.id] });
  assert.deepEqual(e.saw.sort(), [f.id, d.id].sort());
  await notice.recall({ by: 'a', target: f.id, reason: 'wrong' });
  assert.ok(!(await notice.search({ by: 'c', query: 'q' })).some((hit) => hit.id === f.id));
});

test('the recall holds even when Meko will not update the memory', async () => {
  const { meko, notice, f } = await setUp();
  meko.failUpdates = true;
  await notice.recall({ by: 'a', target: f.id, reason: 'wrong' });
  assert.equal(read(await notice.events()).items.get(f.id).status, 'recalled');
});

test('a decision cannot be kept before the one it rests on is settled', async () => {
  const { notice, f, d } = await setUp();
  const e = await notice.decide({ by: 'c', text: 'send', why: 'labelled', restsOn: [d.id] });
  await notice.recall({ by: 'a', target: f.id, reason: 'wrong' });
  await assert.rejects(notice.keep({ by: 'c', target: e.id, why: 'fine' }), Refused);
  await notice.keep({ by: 'b', target: d.id, why: 'fine' });
  assert.deepEqual(await notice.work(), { redo: [], check: [] });
});

test('a ledger longer than one page is read whole', async () => {
  const { notice } = await setUp();
  for (let i = 0; i < 210; i++) await notice.addFact({ by: 'a', text: `fact ${i}` });
  assert.equal((await notice.events()).length, 212);
});

test('a far-off search hit is neither returned nor counted as seen', async () => {
  const { meko, notice, f } = await setUp();
  const real = meko.call.bind(meko);
  meko.call = async (tool, args) => {
    const reply = await real(tool, args);
    if (tool === 'memory_search') reply.results.forEach((hit) => { hit.raw_similarity_score = hit.id === f.id ? 0.9 : 0.21; });
    return reply;
  };
  assert.deepEqual((await notice.search({ by: 'c', query: 'q' })).map((hit) => hit.id), [f.id]);
});

// How much of a recall's reach does searching memories find?
//
// For each fact in worlds.js, suppose it is wrong. The decisions that rest on it are known, because
// each world says so. We ask Meko for the memories closest to that fact and count how many of those
// decisions come back. The ledger follows recorded links, so it finds them all as long as agents
// recorded them; that is by design, not a result. The search numbers are the result.
import { Meko } from '../src/meko.js';
import { read, preview } from '../public/ledger.js';

const meko = Meko.fromEnv();
const start = await meko.call('conversation_create', { agent_id: 'measure', session_id: 'recall-notice-measure' });
const { worlds } = await import('./worlds.js');
const { datapack_id: datapack } = await meko.call('datapack_create', { name: `recall-notice-measure-${Date.now()}`, conversation_id: start.id });
const base = { datapack_id: datapack, conversation_id: start.id, agent_id: 'measure' };

const cases = [];
try {
  for (const world of worlds) {
    const ids = {};
    const events = [];
    const save = async (text) => (await meko.call('memory_add', { ...base, text })).results[0].id;
    for (const [key, text] of Object.entries(world.f)) {
      ids[key] = await save(text);
      events.push({ kind: 'fact', id: ids[key], by: 'x', text });
    }
    for (const [key, [text, on]] of Object.entries(world.d)) {
      ids[key] = await save(text);
      events.push({ kind: 'decision', id: ids[key], by: 'x', text, restsOn: on.map((k) => ids[k]) });
    }
    const { items } = read(events);
    for (const key of Object.keys(world.f)) cases.push({ world, id: ids[key], text: world.f[key], items, reached: preview(events, ids[key]).redo });
  }

  // All six worlds share one datapack, as a team's work does.
  const total = cases.reduce((sum, c) => sum + c.reached.length, 0);
  const direct = (c, id) => c.items.get(id).restsOn.includes(c.id);
  console.log(`${cases.length} facts, ${total} decisions resting on them, ${worlds.length} worlds\n`);
  console.log('search returns   found          one step away   further away   other decisions returned');
  for (const limit of [5, 10, 20]) {
    let found = 0, near = 0, nearAll = 0, extra = 0;
    const decisions = new Set(cases.flatMap((c) => [...c.items.values()].filter((i) => i.kind === 'decision').map((i) => i.id)));
    for (const c of cases) {
      const { results } = await meko.call('memory_search', { ...base, query: c.text, limit });
      const hits = new Set(results.map((r) => r.id));
      nearAll += c.reached.filter((id) => direct(c, id)).length;
      near += c.reached.filter((id) => direct(c, id) && hits.has(id)).length;
      found += c.reached.filter((id) => hits.has(id)).length;
      extra += results.filter((r) => decisions.has(r.id) && !c.reached.includes(r.id)).length;
    }
    const share = (a, b) => `${a}/${b} (${Math.round((100 * a) / b)}%)`;
    console.log([`top ${limit}`.padEnd(16), share(found, total).padEnd(14), share(near, nearAll).padEnd(15), share(found - near, total - nearAll).padEnd(14), extra].join(' '));
  }
} finally {
  await meko.call('datapack_delete', { datapack_id: datapack, conversation_id: start.id });
}

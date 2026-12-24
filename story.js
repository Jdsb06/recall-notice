// A decision's story for someone who has never seen the system: what was known, what was decided
// because of it, and what happened when a fact turned out wrong. Oldest first. No I/O.
import { grounds } from './ledger.js';

const name = (agent) => agent[0].toUpperCase() + agent.slice(1);
const stop = (text) => (/[.!?”]$/.test(text) ? text : `${text}.`);

/** @returns {{ at: number, time: string, kind: string, id: string, text: string }[]} */
export function story(events, state, id) {
  const item = state.items.get(id);
  if (!item) return [];
  const about = [...grounds(state, id), item];
  const steps = about.map((i) => (i.kind === 'fact'
    ? { at: i.at, kind: 'fact', id: i.id, text: `${name(i.by)} noted a fact${i.source ? ` from ${i.source}` : ''}: “${i.text}”` }
    : { at: i.at, kind: 'decision', id: i.id, text: decided(i) }));

  for (const i of about) {
    if (i.recalled) steps.push({ at: i.recalled.at, kind: 'recall', id: i.id, text: `${name(i.recalled.by)} recalled “${i.text}” ${stop(i.recalled.reason)}` });
  }
  if (item.kept) steps.push({ at: item.keptAt, kind: 'keep', id, text: `${name(item.kept.by)} looked at it again and kept it. ${stop(item.kept.why)}` });
  const next = state.items.get(item.replacedBy);
  if (next) steps.push({ at: next.at, kind: 'replace', id: next.id, text: `${name(next.by)} replaced it: “${next.text}” ${stop(next.why)}${done(next)}` });
  return steps.sort((a, b) => a.at - b.at).map((step) => ({ ...step, time: events[step.at].time }));
}

const done = (item) => (item.done ? ` Carried out: ${stop(item.done)}` : '');
const decided = (item) => `${name(item.by)} decided: “${item.text}” ${stop(item.why)}${done(item)}`;

/** Where the decision stands now, in a sentence. */
export function standing(item) {
  return {
    stands: item.kept ? 'It was checked after a recall and still holds.' : 'Nothing it rests on has been recalled.',
    redo: 'It has to be redone.',
    check: `A search showed ${name(item.by)} a fact that was later recalled, so it needs a look.`,
    replaced: 'It has been replaced.',
    recalled: 'It has been recalled.',
  }[item.status];
}

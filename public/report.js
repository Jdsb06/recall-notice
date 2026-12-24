import { read, workList, grounds, preview } from './ledger.js';
import { story, standing } from './story.js';

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
};
const name = (agent) => agent[0].toUpperCase() + agent.slice(1);
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const clock = (time) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const day = (time) => new Date(time).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });

async function load() {
  try {
    const response = await fetch('api/events');
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw new Error('no server');
    return await response.json();
  } catch {
    return (await fetch('recorded.json')).json();
  }
}

const link = (item, text = item.text) => (item.kind === 'decision' ? el('a', { href: `#${item.id}`, textContent: text }) : text);

function outcome(state, item) {
  const next = state.items.get(item.replacedBy);
  if (next) return el('span', {}, 'Replaced by: ', link(next));
  return item.kept ? `Kept. ${item.kept.why}` : standing(item);
}

function recallSection(events, state, fact) {
  const reached = preview(events.slice(0, fact.recalled.at), fact.id);
  const row = (id, word) => {
    const item = state.items.get(id);
    return el('tr', {}, el('td', {}, link(item)), el('td', { textContent: name(item.by) }), el('td', { textContent: word }),
      el('td', { textContent: item.done ?? 'No' }), el('td', {}, outcome(state, item)));
  };
  const rows = [...reached.redo.map((id) => row(id, 'Redo')), ...reached.check.map((id) => row(id, 'Check'))];
  return el('section', {},
    el('h2', { textContent: `Recalled: ${fact.text}` }),
    el('p', { textContent: `Noted by ${name(fact.by)}${fact.source ? ` from ${fact.source}` : ''}. Recalled by ${name(fact.recalled.by)} at ${clock(events[fact.recalled.at].time)}. ${fact.recalled.reason}` }),
    rows.length ? el('div', { className: 'wide' }, el('table', {},
      el('tr', {}, ...['Decision it reached', 'Agent', 'Needed', 'Already carried out', 'Outcome'].map((t) => el('th', { textContent: t }))), ...rows))
      : el('p', { textContent: 'It reached no decisions.' }));
}

function decisionSection(events, state, item, number) {
  const sources = grounds(state, item.id).filter((i) => i.kind === 'fact' && !i.restsOn.length).length;
  const section = el('section', { id: item.id, className: 'decision' },
    el('h3', {}, `${number}. ${item.text}`),
    el('p', { className: item.status, textContent: `Made by ${name(item.by)}. It traces back to ${count(sources, 'fact')}. ${standing(item)}` }),
    el('ol', {}, ...story(events, state, item.id).map((step) => el('li', { className: step.id === item.id && step.kind === 'decision' ? 'this' : step.kind },
      el('time', { textContent: clock(step.time) }), el('span', { textContent: step.text })))));
  return section;
}

const events = await load();
const state = read(events);
const decisions = state.order.filter((i) => i.kind === 'decision');
const recalled = state.order.filter((i) => i.recalled);
const { redo, check } = workList(state);
const agents = new Set(state.order.map((i) => i.by));

if (!events.length) document.getElementById('lead').textContent = 'No facts or decisions yet.';
else {
  const open = redo.length + check.length;
  document.getElementById('lead').textContent = `${day(events[0].time)}. ${count(agents.size, 'agent')} made ${count(decisions.length, 'decision')}. `
    + `${count(recalled.length, 'fact')} recalled. ${open ? `${count(open, 'decision')} still ${open === 1 ? 'needs' : 'need'} work.` : 'Nothing is waiting to be redone.'}`;
  document.getElementById('report').append(
    ...recalled.map((fact) => recallSection(events, state, fact)),
    el('h2', { textContent: 'Every decision, step by step' }),
    ...decisions.map((item, i) => decisionSection(events, state, item, i + 1)),
    el('p', { className: 'about', textContent: 'This page is worked out from the events agents recorded in Meko. No model writes or summarises any of it. It shows what agents said they relied on; a reason nobody recorded cannot appear here.' }));
  // The section a link points at did not exist when the page opened.
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}

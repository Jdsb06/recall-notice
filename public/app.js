import { read, workList, trail, grounds, preview } from './ledger.js';

const $ = (id) => document.getElementById(id);
const WORDS = { recalled: 'Recalled', redo: 'Redo', check: 'Check', replaced: 'Replaced' };

let live = false;
let recorded = [];   // the recorded run
let extra = [];      // what the visitor did on top of it
let at = 0;          // how many recorded events are showing
let events = [];
let state = read([]);
let selected = null;
let would = { redo: [], check: [] };

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
};
const name = (agent) => agent[0].toUpperCase() + agent.slice(1);
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ---- Loading

async function start() {
  try {
    const response = await fetch('api/events');
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw new Error('no server');
    live = true;
    recorded = await response.json();
    at = recorded.length;
    setInterval(poll, 3000);
  } catch {
    recorded = await (await fetch('recorded.json')).json();
    at = recorded.findIndex((e) => e.kind === 'recall') + 1;
    $('player').hidden = false;
    $('step').max = steps().length - 1;
  }
  $('about').textContent = live
    ? 'Live from Meko.'
    : 'A recorded run against Meko, with scripted agents. The kitchen and its suppliers are made up. Try recalling a different fact.';
  update();
  selected = state.order.findLast((i) => i.status === 'recalled')?.id ?? null;
  update();
}

async function poll() {
  try {
    const fresh = await (await fetch('api/events')).json();
    if (fresh.length === recorded.length) return;
    recorded = fresh;
    at = recorded.length;
    update();
  } catch { /* the next poll tries again */ }
}

// Searches change nothing on the board, so the player steps over them.
const steps = () => recorded.map((e, i) => (e.kind === 'search' ? 0 : i + 1)).filter(Boolean);

function goTo(step) {
  const list = steps();
  at = list[Math.max(0, Math.min(step, list.length - 1))];
  extra = [];
  const last = recorded[at - 1];
  selected = last.id ?? last.target;
  update();
}

// ---- Drawing

function update() {
  events = [...recorded.slice(0, at), ...extra];
  state = read(events);
  if (!state.items.has(selected)) selected = null;
  const item = state.items.get(selected);
  would = item?.kind === 'fact' && !item.recalled ? preview(events, selected) : { redo: [], check: [] };
  drawNews();
  drawLanes();
  drawDetail();
  drawLines();
  const list = steps();
  const step = list.indexOf(at);
  $('step').value = step;
  $('back').disabled = step <= 0;
  $('next').disabled = step >= list.length - 1;
}

function drawNews() {
  const { redo, check } = workList(state);
  const recalls = state.order.filter((i) => i.recalled);
  const last = events.findLast((e) => e.kind !== 'search');
  if (!last) $('news').textContent = 'No facts or decisions yet.';
  else if (last.kind === 'recall' || (redo.length + check.length && recalls.length)) {
    const parts = [redo.length && `${redo.length} to redo`, check.length && `${check.length} to check`].filter(Boolean);
    $('news').textContent = parts.length
      ? `${count(recalls.length, 'fact')} recalled. ${parts.join(', ')}.`
      : `${count(recalls.length, 'fact')} recalled. Nothing needs redoing.`;
  } else if (recalls.length) $('news').textContent = `${count(recalls.length, 'fact')} recalled. Everything that rested on ${recalls.length === 1 ? 'it' : 'them'} is settled.`;
  else $('news').textContent = `${name(last.by)} ${last.kind === 'fact' ? 'noted a fact' : 'made a decision'}.`;
}

function ticket(item) {
  const reach = would.redo.includes(item.id) ? 'would-redo' : would.check.includes(item.id) ? 'would-check' : '';
  const word = { 'would-redo': 'Would be redone', 'would-check': 'Would be checked' }[reach]
    ?? (item.status === 'stands' ? null : WORDS[item.status]);
  const button = el('button', { type: 'button', className: `ticket ${item.status} ${reach}` },
    word && el('b', { textContent: word }),
    el('span', { textContent: item.text }),
    item.done && el('small', { textContent: item.done }));
  button.dataset.id = item.id;
  button.setAttribute('aria-pressed', item.id === selected);
  button.onclick = () => select(item.id);
  return button;
}

function select(id) {
  selected = id;
  update();
  document.querySelector(`.ticket[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}

function drawLanes() {
  const decisions = state.order.filter((i) => i.kind === 'decision');
  const agents = [...new Set(decisions.map((i) => i.by))];
  const lane = (title, items) => el('div', { className: 'lane' }, el('h2', { textContent: title }), ...items.map(ticket));
  $('lanes').replaceChildren(
    lane('Facts', state.order.filter((i) => i.kind === 'fact')),
    ...agents.map((agent) => lane(name(agent), decisions.filter((i) => i.by === agent))),
  );
}

function drawLines() {
  const box = $('board').getBoundingClientRect();
  const spot = (id) => document.querySelector(`.ticket[data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect();
  const lit = new Set(selected ? [selected, ...grounds(state, selected).map((i) => i.id), ...would.redo] : []);
  const paths = [];
  for (const item of state.order) {
    for (const under of item.restsOn) {
      const a = spot(under);
      const b = spot(item.id);
      if (!a || !b) continue;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const y1 = a.top + a.height / 2 - box.top;
      const y2 = b.top + Math.min(b.height / 2, 30) - box.top;
      if (Math.abs(a.left - b.left) < 5) { // same lane: go round the left side
        const x = a.left - box.left;
        path.setAttribute('d', `M${x} ${y1}C${x - 22} ${y1} ${x - 22} ${y2} ${x} ${y2}`);
      } else {
        const forward = a.left < b.left;
        const x1 = (forward ? a.right : a.left) - box.left;
        const x2 = (forward ? b.left : b.right) - box.left;
        const bend = forward ? 26 : -26;
        path.setAttribute('d', `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`);
      }
      const broken = item.status === 'redo' && ['recalled', 'redo', 'replaced'].includes(state.items.get(under)?.status);
      const on = lit.has(item.id) && lit.has(under);
      path.setAttribute('class', broken ? 'broken' : on ? 'lit' : lit.size || item.status === 'replaced' ? 'faint' : '');
      paths.push([broken || on ? 1 : 0, path]);
    }
  }
  $('lines').replaceChildren(...paths.sort((x, y) => x[0] - y[0]).map(([, path]) => path));
}

function row(item, note) {
  const button = el('button', { type: 'button', onclick: () => select(item.id) },
    item.text, el('small', { textContent: note }));
  return el('li', {}, button);
}
const list = (title, rows) => (rows.length ? [el('h3', { textContent: title }), el('ul', {}, ...rows)] : []);

function drawDetail() {
  const item = state.items.get(selected);
  if (!item) {
    $('detail').replaceChildren(el('p', { textContent: 'Pick a fact to see what rests on it, or a decision to see why it was made.' }));
    return;
  }
  const parts = [el('h2', { textContent: item.text })];
  const origin = item.kind === 'fact'
    ? `Noted by ${item.by}${item.source ? `, from: ${item.source}` : ''}.`
    : `Decided by ${item.by}. ${item.why ?? ''}`;
  parts.push(el('p', { textContent: origin }));
  if (item.done) parts.push(el('p', { textContent: `Already done: ${item.done}.` }));
  const saved = recorded.some((e) => e.id === item.id); // the report knows nothing of what a visitor tries here
  if (item.kind === 'decision' && saved) parts.push(el('p', {}, el('a', { href: `report.html#${item.id}`, textContent: 'Explain this decision step by step' })));

  if (item.recalled) {
    parts.push(el('p', {}, el('span', { className: 'word recalled', textContent: `Recalled by ${item.recalled.by}. ` }), item.recalled.reason));
    const { redo, check } = workList(state);
    parts.push(...list('To redo, in this order', redo.map((i) => row(i, i.done ? `${name(i.by)}. Already done: ${i.done}` : name(i.by)))));
    parts.push(...list('To check: seen in a search, not relied on', check.map((i) => row(i, name(i.by)))));
  } else if (item.status === 'redo' || item.status === 'check') {
    parts.push(el('p', {}, el('span', { className: `word ${item.status}`, textContent: item.status === 'redo' ? 'Has to be redone.' : 'Needs a look.' })));
    parts.push(...list(item.status === 'redo' ? 'Because it rests on' : 'Because a search showed',
      trail(state, item.id).slice(1).map((i) => row(i, i.recalled ? `Recalled: ${i.recalled.reason}` : name(i.by)))));
    parts.push(form('keep'));
  } else {
    if (item.replacedBy) parts.push(...list('Replaced by', [row(state.items.get(item.replacedBy), name(state.items.get(item.replacedBy).by))]));
    if (item.kept) parts.push(el('p', {}, el('span', { className: 'word', textContent: `Kept by ${item.kept.by}. ` }), item.kept.why));
    parts.push(...list('Rests on', grounds(state, item.id).map((i) => row(i, i.source ? `${name(i.by)}, from: ${i.source}` : name(i.by)))));
    if (item.kind === 'fact') {
      const reached = [...would.redo, ...would.check].map((id) => state.items.get(id));
      parts.push(...list('If this is wrong', reached.map((i) => row(i,
        `${would.redo.includes(i.id) ? 'Redo' : 'Check'}. ${i.done ? `Already done: ${i.done}` : name(i.by)}`))));
      if (!reached.length) parts.push(el('p', { textContent: 'No decision rests on this yet.' }));
      parts.push(form('recall'));
    }
  }
  $('detail').replaceChildren(...parts);
}

function form(kind) {
  const recall = kind === 'recall';
  const field = (id, label, required) => [
    el('label', { htmlFor: id, textContent: label }),
    el('textarea', { id, rows: 2, required }),
  ];
  const node = el('form', {},
    ...field('reason', recall ? 'What is wrong with it?' : 'It still holds because', true),
    ...(recall ? field('replacement', 'The correct fact, if you know it', false) : []),
    el('p', { id: 'error' }),
    el('button', { className: recall ? 'recall' : '', textContent: recall ? 'Recall this fact' : 'Keep it' }));
  node.onsubmit = async (event) => {
    event.preventDefault();
    const reason = $('reason').value.trim();
    if (!reason) return;
    try {
      await act(kind, reason, recall ? $('replacement').value.trim() : '');
    } catch (error) {
      $('error').textContent = error.message;
    }
  };
  return node;
}

async function act(kind, reason, replacement) {
  const target = selected;
  if (live) {
    const body = kind === 'recall' ? { target, reason, replacement } : { target, why: reason };
    const response = await fetch(`api/${kind}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error((await response.json()).error);
    await poll();
    return;
  }
  if (kind === 'keep') {
    const under = state.items.get(target).restsOn.some((id) => state.items.get(id)?.status === 'redo');
    if (under) throw new Error('Settle the decision it rests on first.');
    extra.push({ kind, target, by: 'you', why: reason });
  } else {
    extra.push({ kind, target, by: 'you', reason });
    if (replacement) extra.push({ kind: 'fact', id: `local-${events.length}`, by: 'you', text: replacement, source: null, from: [] });
  }
  update();
}

$('back').onclick = () => goTo(steps().indexOf(at) - 1);
$('next').onclick = () => goTo(steps().indexOf(at) + 1);
$('step').oninput = (event) => goTo(Number(event.target.value));
new ResizeObserver(drawLines).observe($('lanes'));
document.fonts.ready.then(drawLines);
start();

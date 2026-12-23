// The ledger: what follows from a list of events. No I/O, so the web page runs this same file.
//
// Events, oldest first:
//   fact     { id, text, by, source, from: [ids] }
//   decision { id, text, by, why, restsOn: [ids], saw: [ids], done, replaces }
//   search   { by, query, ids }
//   recall   { target, by, reason, replacement }
//   keep     { target, by, why }        a decision looked at again after a recall, and left as it is

export function read(events) {
  const items = new Map();
  const order = [];

  events.forEach((event, at) => {
    if (event.kind === 'fact' || event.kind === 'decision') {
      const item = {
        restsOn: [], saw: [], done: null, replaces: null, source: null,
        ...event,
        at,
        recalled: null, replacedBy: null, replacedAt: -1, keptAt: -1, kept: null,
      };
      if (event.kind === 'fact') item.restsOn = event.from ?? [];
      items.set(item.id, item);
      order.push(item);
      const old = items.get(item.replaces);
      if (old) Object.assign(old, { replacedBy: item.id, replacedAt: at });
    } else if (event.kind === 'recall') {
      const item = items.get(event.target);
      if (item && !item.recalled) item.recalled = { ...event, at };
    } else if (event.kind === 'keep') {
      const item = items.get(event.target);
      if (item) Object.assign(item, { keptAt: at, kept: event });
    }
  });

  // An item can only rest on items made before it, so one pass in order settles everything.
  for (const item of order) {
    item.brokenAt = -1;
    item.brokenBy = null;
    for (const id of item.restsOn) {
      const under = items.get(id);
      if (!under) continue;
      const since = Math.max(under.recalled?.at ?? -1, under.replacedAt, under.brokenAt);
      if (since > item.keptAt && since > item.brokenAt) {
        item.brokenAt = since;
        item.brokenBy = id;
      }
    }
    item.sawRecalled = item.saw.filter((id) => {
      const recall = items.get(id)?.recalled;
      return recall && recall.at > item.at && recall.at > item.keptAt;
    });
    item.status = statusOf(item);
  }
  return { items, order };
}

function statusOf(item) {
  if (item.recalled) return 'recalled';
  if (item.replacedBy) return 'replaced';
  if (item.brokenAt >= 0) return 'redo';
  if (item.sawRecalled.length) return 'check';
  return 'stands';
}

/** From a broken item down to the recalled fact, one step at a time. */
export function trail(state, id) {
  const steps = [];
  let item = state.items.get(id);
  while (item) {
    steps.push(item);
    item = item.recalled ? null : state.items.get(item.brokenBy ?? item.sawRecalled[0]);
  }
  return steps;
}

/** Everything an item rests on, nearest first. */
export function grounds(state, id) {
  const seen = new Set([id]);
  const found = [];
  let level = state.items.get(id)?.restsOn ?? [];
  while (level.length) {
    const next = [];
    for (const under of level) {
      const item = state.items.get(under);
      if (!item || seen.has(under)) continue;
      seen.add(under);
      found.push(item);
      next.push(...item.restsOn);
    }
    level = next;
  }
  return found;
}

/**
 * What needs work, in an order that can be followed: nothing comes before something it rests on.
 * Among those that are ready, decisions already carried out come first.
 */
export function workList(state) {
  const redo = state.order.filter((i) => i.status === 'redo');
  const waiting = new Set(redo.map((i) => i.id));
  const list = [];
  while (waiting.size) {
    const ready = redo.filter((i) => waiting.has(i.id) && !i.restsOn.some((id) => waiting.has(id)));
    ready.sort((a, b) => Boolean(b.done) - Boolean(a.done) || a.at - b.at);
    for (const item of ready) {
      waiting.delete(item.id);
      list.push(item);
    }
  }
  return { redo: list, check: state.order.filter((i) => i.status === 'check') };
}

/** What a recall would touch, without recording one. */
export function preview(events, target) {
  const before = read(events);
  const after = read([...events, { kind: 'recall', target, by: 'preview', reason: '' }]);
  const changed = (status) => after.order
    .filter((i) => i.status === status && before.items.get(i.id).status !== status)
    .map((i) => i.id);
  return { redo: changed('redo'), check: changed('check') };
}

/** What this agent's searches returned since its last decision. */
export function sawSince(events, agent) {
  const seen = new Set();
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event.by !== agent) continue;
    if (event.kind === 'decision') break;
    if (event.kind === 'search') event.ids.forEach((id) => seen.add(id));
  }
  return [...seen];
}

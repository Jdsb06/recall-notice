// Recall Notice over Meko. Meko holds everything: no file or database of our own.
//
// - Each fact and decision is a Meko memory, so every agent can find it by meaning.
// - Each event is also a turn in one Meko conversation, the ledger, with its reasoning. Turns are
//   ordered and can be read back whole, which search can't promise.

import { read, workList, trail, grounds, preview, sawSince } from '../public/ledger.js';
import { story } from '../public/story.js';

const KEEPER = 'recall_notice';
const PAGE = 100;
// Meko returns memories down to a cosine of 0.2. That far off they are noise, and a decision made after
// seeing one would be flagged for a check it doesn't need.
const CLOSE_ENOUGH = 0.35;

export class Refused extends Error {}

export class Notice {
  constructor(meko) {
    this.meko = meko;
  }

  async open() {
    this.ledger ??= (await this.meko.call('conversation_create', {
      agent_id: KEEPER,
      session_id: 'recall-notice-ledger',
      title: 'Recall Notice ledger',
      datapack_id: this.meko.datapack,
    })).id;
    return this;
  }

  async events() {
    await this.open();
    const turns = [];
    for (;;) {
      const page = await this.meko.call('conversation_get', {
        conversation_id: this.ledger, agent_id: KEEPER, datapack_id: this.meko.datapack,
        include_messages: true, limit: PAGE, offset: turns.length,
      });
      const messages = page.messages ?? []; // left out while the conversation is empty
      turns.push(...messages);
      if (messages.length < PAGE) break;
    }
    return turns
      .filter((turn) => turn.metadata?.recallNotice)
      .map((turn) => ({ ...turn.metadata.recallNotice, time: turn.created_at }));
  }

  async #record(event, { input, output, reasoning }) {
    await this.meko.call('conversation_add_message', {
      conversation_id: this.ledger, agent_id: KEEPER, datapack_id: this.meko.datapack,
      input, output, reasoning, metadata: JSON.stringify({ recallNotice: event }),
    });
    return event;
  }

  async #save(text, by, metadata) {
    const reply = await this.meko.call('memory_add', {
      text, agent_id: by, conversation_id: this.ledger, datapack_id: this.meko.datapack,
      metadata: JSON.stringify(metadata),
    });
    return reply.results[0].id;
  }

  async addFact({ by, text, source = null, from = [] }) {
    const state = read(await this.events());
    from = unique(from);
    this.#mustStand(state, from);
    const id = await this.#save(text, by, { kind: 'fact', source });
    return this.#record({ kind: 'fact', id, by, text, source, from }, {
      input: `${by} noted a fact`, output: text, reasoning: source ? `Source: ${source}` : undefined,
    });
  }

  async search({ by, query, limit = 8 }) {
    const state = read(await this.events());
    const reply = await this.meko.call('memory_search', {
      query, agent_id: by, conversation_id: this.ledger, datapack_id: this.meko.datapack,
      limit: limit * 2, // recalled and replaced ones are dropped below
    });
    const found = [];
    for (const hit of reply.results) {
      if ((hit.raw_similarity_score ?? hit.score) < CLOSE_ENOUGH) continue;
      const item = state.items.get(hit.id);
      if (!item || item.status === 'recalled' || item.status === 'replaced') continue;
      found.push({ ...brief(item), score: hit.score });
      if (found.length === limit) break;
    }
    await this.#record({ kind: 'search', by, query, ids: found.map((f) => f.id) }, {
      input: query, output: `${found.length} found for ${by}`,
    });
    return found;
  }

  async decide({ by, text, why, restsOn, done = null, replaces = null }) {
    const events = await this.events();
    const state = read(events);
    restsOn = unique(restsOn);
    if (!restsOn.length) {
      throw new Refused('Say what this rests on: pass the id of at least one fact or decision.');
    }
    this.#mustStand(state, restsOn);
    if (replaces) {
      const old = state.items.get(replaces);
      if (old?.kind !== 'decision') throw new Refused(`No decision has the id ${replaces}.`);
      if (old.replacedBy) throw new Refused(`That decision was already replaced by ${old.replacedBy}.`);
      if (restsOn.includes(replaces)) throw new Refused('A decision cannot rest on the one it replaces.');
    }
    const saw = sawSince(events, by).filter((id) => !restsOn.includes(id) && id !== replaces);
    const id = await this.#save(text, by, { kind: 'decision', restsOn });
    if (replaces) await this.#mark(state.items.get(replaces), 'REPLACED', text);
    return this.#record({ kind: 'decision', id, by, text, why, restsOn, saw, done, replaces }, {
      input: `${by} decided`, output: text, reasoning: why,
    });
  }

  async recall({ by, target, reason, replacement = null, source = null }) {
    const state = read(await this.events());
    const item = state.items.get(target);
    if (!item) throw new Refused(`Nothing has the id ${target}.`);
    if (item.kind !== 'fact') {
      throw new Refused('Only facts are recalled. To change a decision, make a new one with "replaces".');
    }
    if (item.recalled) throw new Refused(`Already recalled by ${item.recalled.by}: ${item.recalled.reason}`);

    // The recall goes in first: if a later step fails, the wrong fact is already out.
    await this.#record({ kind: 'recall', by, target, reason }, {
      input: `${by} recalled: ${item.text}`, output: reason,
    });
    await this.#mark(item, 'RECALLED', replacement ?? reason);
    const fact = replacement ? await this.addFact({ by, text: replacement, source }) : null;
    const work = workList(read(await this.events()));
    return { recalled: target, replacement: fact, redo: work.redo.map(brief), check: work.check.map(brief) };
  }

  async keep({ by, target, why }) {
    const state = read(await this.events());
    const item = state.items.get(target);
    if (item?.status !== 'redo' && item?.status !== 'check') {
      throw new Refused('Only something waiting to be redone or checked can be kept.');
    }
    const under = item.restsOn.filter((id) => state.items.get(id)?.status === 'redo');
    if (under.length) throw new Refused(`Settle what it rests on first: ${under.join(', ')}.`);
    return this.#record({ kind: 'keep', by, target, why }, {
      input: `${by} looked again at: ${item.text}`, output: 'Kept as it is', reasoning: why,
    });
  }

  async work({ by = null } = {}) {
    const state = read(await this.events());
    const { redo, check } = workList(state);
    const mine = (list) => list.filter((i) => !by || i.by === by)
      .map((i) => ({ ...brief(i), why: i.why, because: trail(state, i.id).slice(1).map(brief) }));
    return { redo: mine(redo), check: mine(check) };
  }

  async why({ id }) {
    const events = await this.events();
    const state = read(events);
    const item = state.items.get(id);
    if (!item) throw new Refused(`Nothing has the id ${id}.`);
    return {
      ...brief(item), story: story(events, state, id).map((step) => step.text), why: item.why ?? null, saw: item.saw,
      restsOn: grounds(state, id).map((i) => ({ ...brief(i), source: i.source })),
    };
  }

  async preview({ target }) {
    return preview(await this.events(), target);
  }

  // An agent connected straight to Meko never sees the ledger, so the memory itself says it too.
  // Only its writer may update a memory in Meko. The ledger keeps the first wording.
  async #mark(item, word, text) {
    try {
      await this.meko.call('memory_update', {
        memory_id: item.id, agent_id: item.by, conversation_id: this.ledger,
        datapack_id: this.meko.datapack, text: `${word}. Do not use. Now: ${text}`,
      });
    } catch (error) {
      console.error(`Could not mark ${item.id} in Meko: ${error.message}`);
    }
  }

  #mustStand(state, ids) {
    for (const id of ids) {
      const item = state.items.get(id);
      if (!item) throw new Refused(`Nothing has the id ${id}. Use ids that search returned.`);
      if (item.status === 'recalled') {
        throw new Refused(`"${item.text}" was recalled by ${item.recalled.by}: ${item.recalled.reason}`);
      }
      if (item.status === 'replaced') {
        throw new Refused(`"${item.text}" was replaced by ${item.replacedBy}. Rest on that one.`);
      }
      if (item.status === 'redo') {
        throw new Refused(`"${item.text}" rests on something recalled. ${item.by} has to redo it first.`);
      }
    }
  }
}

const unique = (ids) => [...new Set(ids)];

const brief = (item) => ({
  id: item.id, kind: item.kind, text: item.text, by: item.by, status: item.status, done: item.done,
});

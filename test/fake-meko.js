// Just enough of Meko's tools for the tests that don't need the real one.
export class FakeMeko {
  constructor() {
    this.datapack = 'test';
    this.memories = new Map();
    this.turns = [];
    this.failUpdates = false;
  }

  async call(tool, args) {
    if (tool === 'conversation_create') return { id: 'ledger' };
    if (tool === 'memory_add') {
      const id = `m${this.memories.size + 1}`;
      this.memories.set(id, { id, memory: args.text, agent_id: args.agent_id });
      return { results: [{ id }] };
    }
    if (tool === 'memory_update') {
      if (this.failUpdates) throw new Error('memory_is_promoted');
      this.memories.get(args.memory_id).memory = args.text;
      return {};
    }
    if (tool === 'memory_search') {
      return { results: [...this.memories.values()].slice(0, args.limit).map((m) => ({ ...m, score: 1 })) };
    }
    if (tool === 'conversation_add_message') {
      this.turns.push({ metadata: JSON.parse(args.metadata), created_at: `${this.turns.length}` });
      return {};
    }
    if (tool === 'conversation_get') {
      return { messages: this.turns.slice(args.offset, args.offset + args.limit) };
    }
    throw new Error(`No fake for ${tool}`);
  }
}

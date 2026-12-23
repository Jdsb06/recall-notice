// The whole story against a real Meko, through real MCP servers: one process per agent.
// Skipped unless MEKO_TOKEN is set.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { Meko } from '../src/meko.js';

const skip = process.env.MEKO_TOKEN ? false : 'MEKO_TOKEN is not set';

test('separate agent processes share recalls through Meko alone', { skip }, async (t) => {
  const meko = Meko.fromEnv();
  const start = await meko.call('conversation_create', { agent_id: 'test', session_id: 'recall-notice-test' });
  const { datapack_id: datapack } = await meko.call('datapack_create', { name: `recall-notice-test-${Date.now()}`, conversation_id: start.id });
  t.after(() => meko.call('datapack_delete', { datapack_id: datapack, conversation_id: start.id }));

  const agent = async (name) => {
    const client = new Client({ name, version: '1' });
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [new URL('../src/mcp.js', import.meta.url).pathname],
      env: { ...process.env, AGENT_NAME: name, MEKO_DATAPACK: datapack },
    }));
    t.after(() => client.close());
    return async (tool, args = {}) => {
      const reply = await client.callTool({ name: tool, arguments: args });
      const text = reply.content[0].text;
      return reply.isError ? { refused: text } : JSON.parse(text);
    };
  };
  const buying = await agent('buying');
  const labels = await agent('labels');

  const paste = await buying('remember', { text: 'Marigold curry paste contains no nuts.', source: 'March sheet' });
  const [found] = await labels('search', { query: 'are there nuts in the curry paste?' });
  assert.equal(found.id, paste.id);
  const label = await labels('decide', { text: 'Label the curry “No nuts”.', why: 'The paste has none.', restsOn: [paste.id], done: '60 printed' });

  const recalled = await buying('recall', { target: paste.id, reason: 'New sheet lists cashew.', replacement: 'Marigold curry paste contains cashew.' });
  assert.deepEqual(recalled.redo.map((i) => i.id), [label.id]);

  const work = await labels('work');
  assert.equal(work.redo[0].because[0].id, paste.id);
  assert.match((await labels('decide', { text: 'x', why: 'y', restsOn: [paste.id] })).refused, /recalled by buying/);
  await labels('decide', { text: 'Label the curry “Contains cashew”.', why: 'The new sheet.', restsOn: [recalled.replacement.id], replaces: label.id });
  assert.deepEqual(await labels('work'), { redo: [], check: [] });

  // An agent that talks to Meko directly, without this server, is warned by the memory itself.
  const direct = await meko.call('memory_get_by_id', { memory_id: paste.id, conversation_id: start.id, datapack_id: datapack });
  assert.match(direct.memory, /^RECALLED\. Do not use\. Now: Marigold curry paste contains cashew\./);
});

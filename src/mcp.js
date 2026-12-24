#!/usr/bin/env node
// The MCP server an agent connects to. One process per agent; Meko is all they share.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { Meko, MekoError } from './meko.js';
import { Notice, Refused } from './notice.js';

const by = process.env.AGENT_NAME;
if (!by) {
  console.error('Set AGENT_NAME to who this agent is, such as "labels".');
  process.exit(1);
}
const notice = new Notice(Meko.fromEnv());

const server = new McpServer({ name: 'recall-notice', version: '0.1.0' }, {
  instructions:
    'You share facts and decisions with other agents. Call work first: finish what it lists before '
    + 'anything new. Search before you decide. Every decision names the ids it rests on, all of them, '
    + 'and only ones that would change it if they were wrong. If you learn a fact is wrong, recall it.',
});

function tool(name, description, inputSchema, run) {
  server.registerTool(name, { description, inputSchema }, async (args) => {
    try {
      return { content: [{ type: 'text', text: JSON.stringify(await run(args), null, 1) }] };
    } catch (error) {
      if (!(error instanceof Refused || error instanceof MekoError)) throw error;
      return { content: [{ type: 'text', text: error.message }], isError: true };
    }
  });
}

const id = z.string().describe('An id that search, work or remember returned');

tool('work', 'Your decisions to redo or check because a fact was recalled, in the order to do them.',
  {}, () => notice.work({ by }));

tool('search', 'Find facts and decisions by meaning. Recalled ones are left out.',
  { query: z.string(), limit: z.number().int().min(1).max(25).optional() },
  (args) => notice.search({ by, ...args }));

tool('remember', 'Save a fact for every agent to use.', {
  text: z.string().describe('One fact, in a sentence that makes sense alone'),
  source: z.string().optional().describe('Where it comes from: a document, a person, a reading'),
  from: z.array(id).optional().describe('Facts it was worked out from'),
}, (args) => notice.addFact({ by, ...args }));

tool('decide', 'Record a decision and what it rests on.', {
  text: z.string().describe('What was decided'),
  why: z.string().describe('The reason, in a sentence or two'),
  restsOn: z.array(id).describe('Every fact or decision that would change this if it were wrong'),
  done: z.string().optional().describe('What has already happened because of it, such as "60 labels printed"'),
  replaces: id.optional().describe('The decision this one takes the place of'),
}, (args) => notice.decide({ by, ...args }));

tool('recall', 'Take back a fact that is wrong. Returns every decision it reaches.', {
  target: id, reason: z.string(),
  replacement: z.string().optional().describe('The correct fact, if known'),
  source: z.string().optional().describe('Where the correct fact comes from'),
}, (args) => notice.recall({ by, ...args }));

tool('keep', 'Say a decision still holds after a recall, and why.',
  { target: id, why: z.string() }, (args) => notice.keep({ by, ...args }));

tool('why', 'Why a decision was made: everything it rests on, down to the first sources, and its story in plain words.',
  { id }, (args) => notice.why(args));

await server.connect(new StdioServerTransport());

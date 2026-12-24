# Recall Notice

When a fact your agents share turns out wrong, find every decision that rests on it.

A supplier's sheet says a curry paste has no nuts. One agent plans Saturday's menu on it, a second prints 60 "No nuts" labels, a third loads 14 boxes for a school's nut-free table. Then the supplier sends a new sheet: it has cashew.

Correcting the shared memory fixes the next answer. The 60 labels are still on the boxes. Recall Notice lists the three decisions that have to be redone, in the order to redo them, and one more that needs a look.

![The board just after the recall](docs/board.png)

**[Step through the recorded run](https://jdsb06.github.io/recall-notice/)** in your browser, or read its **[audit report](https://jdsb06.github.io/recall-notice/report.html)**: 11 decisions, each explained step by step from its trace.

Built for ContextCon, themes "Best auditability" and shared memory. Context layer: [Meko](https://github.com/yugabyte/meko).

## How it works

Each agent connects to the Recall Notice MCP server and gets seven tools:

| Tool | What it does |
|---|---|
| `work` | This agent's decisions to redo or check, in order |
| `search` | Find facts and decisions by meaning; recalled ones are left out |
| `remember` | Save a fact, with its source |
| `decide` | Record a decision, why, and the ids it rests on |
| `recall` | Take back a wrong fact and see what it reaches |
| `keep` | Say a decision still holds after a recall, and why |
| `why` | Everything a decision rests on, down to the first sources, and its story in plain words |

After a recall, a decision is in one of three states:

- **Redo:** it rests on the fact, directly or through other decisions.
- **Check:** the agent's search showed the fact before it decided, but it didn't say it relied on it.
- **Stands:** neither.

Nothing new can rest on a recalled fact, or on a decision that is still waiting to be redone. The server refuses it and says why.

### What Meko does here

Recall Notice has no database. Agents run as separate processes and share only Meko.

- **Memories:** each fact and decision is one, under the agent that wrote it, so any agent finds it by meaning (`memory_add`, `memory_search`).
- **A conversation as the ledger:** each event is a turn with its reasoning and links. Turns are ordered and can be read back whole, which search can't promise (`conversation_add_message`, `conversation_get`).
- **`memory_update` on recall:** the memory itself then says it was recalled, so an agent connected straight to Meko is warned too.

### The board, the audit report and picking work up again

- **Board:** `/` steps through every event of a run. Pick a fact to see what would fall with it.
- **Audit report:** `/report.html` lists each recall, what it reached, what had already been carried out and how it was settled. Under it, every decision is told from its first source to its outcome, for someone who has never seen the system. It is plain code over the trace; no model writes it.
- **Resume:** an agent that stopped halfway through a recall calls `work` in a new session and gets what is still open, in order. Nothing is kept in the agent.

`public/ledger.js` works out the states from the events and `public/story.js` tells the stories. Neither has any I/O, and the web pages run the same files as the server.

## Run it

You need Node 22 and [Meko](https://github.com/yugabyte/meko#install) running on your computer (Linux or an Apple Silicon Mac).

```sh
npm install
export MEKO_TOKEN=$(meko token)
npm run demo                      # plays the kitchen story, prints MEKO_DATAPACK=…
MEKO_DATAPACK=… npm run web       # http://127.0.0.1:4310
```

To host the recorded run yourself, serve the `public` folder with any static server.

**Meko Cloud:** set `MEKO_URL` to its MCP address and `MEKO_TOKEN` to an API key. Not tested yet.

### Connect your own agents

One entry per agent. For Claude Code:

```sh
claude mcp add recall-notice -e AGENT_NAME=labels -e MEKO_TOKEN=$(meko token) -e MEKO_DATAPACK=… -- node /path/to/recall-notice/src/mcp.js
```

## Why not just search for the wrong fact?

`npm run measure` tries that on six small made-up workplaces: 24 facts, and 47 cases of a decision resting on one of them. It searches Meko for the wrong fact and counts how many of those decisions come back.

| Search returns | All found | One step away | Further away |
|---|---|---|---|
| Top 5 | 18 of 47 (38%) | 15 of 29 | 3 of 18 |
| Top 10 | 20 of 47 (43%) | 16 of 29 | 4 of 18 |
| Top 20 | 22 of 47 (47%) | 17 of 29 | 5 of 18 |

"Put 14 boxes on the van" doesn't sound like "the paste has no nuts". Search isn't meant to know that one led to the other. The ledger follows the links agents recorded, so it finds all 47 by design; that isn't a test result. The workplaces are small and we wrote them, so read the table as a sign of the gap, not its size.

## Tests

```sh
npm test
```

With `MEKO_TOKEN` set, one test starts two agents as separate MCP processes and runs a recall through a real Meko.

## Limits

- It knows what agents tell it. An agent that relies on a fact and doesn't say so is caught only if a search showed it that fact since its last decision; then it is marked "Check".
- The agents in the demo are scripted. The MCP tools have been tested with a client, not yet with a language model choosing what to call.
- Two agents writing in the same instant can both pass the "is this recalled?" check. The later decision is still marked "Redo".
- The whole ledger is read on every call. That is fine for hundreds of events, not for a hundred thousand.

## Credits

Built with Claude (Claude Code). [Archivo](https://github.com/Omnibus-Type/Archivo) is under the SIL Open Font License. MIT licence for the rest.

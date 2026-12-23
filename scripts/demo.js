// Plays the kitchen story into a new Meko datapack.
//   node scripts/demo.js            keep it in Meko and print the datapack to open
//   node scripts/demo.js --record   also save the events for the web page's recorded run
import { writeFile } from 'node:fs/promises';
import { Meko } from '../src/meko.js';
import { Notice } from '../src/notice.js';
import { read } from '../public/ledger.js';
import { kitchen } from './kitchen.js';

export async function newDatapack(meko, name) {
  const start = await meko.call('conversation_create', { agent_id: 'recall_notice', session_id: 'recall-notice-setup' });
  const made = await meko.call('datapack_create', { name, conversation_id: start.id });
  meko.datapack = made.datapack_id;
  return made.datapack_id;
}

const meko = Meko.fromEnv();
const datapack = await newDatapack(meko, `recall-notice-demo-${Date.now()}`);
const notice = new Notice(meko);
await kitchen(notice);

const events = await notice.events();
for (const item of read(events).order) {
  console.log(`${item.status.padEnd(9)} ${item.by.padEnd(9)} ${item.text}`);
}
if (process.argv.includes('--record')) {
  await writeFile(new URL('../public/recorded.json', import.meta.url), JSON.stringify(events, null, 1));
  console.log('\nSaved public/recorded.json');
}
console.log(`\nMEKO_DATAPACK=${datapack}`);

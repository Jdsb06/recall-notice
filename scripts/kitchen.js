// The story the demo plays: a catering kitchen, four agents, one wrong spec sheet.
// The agents here are scripted, so the run is the same every time. Names and firms are made up.

export async function kitchen(notice, onStep = () => {}) {
  const step = async (promise) => { const result = await promise; await onStep(); return result; };
  const fact = (by, text, source) => step(notice.addFact({ by, text, source }));
  const look = (by, query, limit) => step(notice.search({ by, query, limit }));
  const decide = (by, d) => step(notice.decide({ by, ...d }));

  const paste = await fact('buying', 'Marigold curry paste contains no nuts.', 'Marigold spec sheet, March');
  const price = await fact('buying', 'Marigold curry paste costs £6.40 a kilo, delivered Tuesdays.', 'Marigold price list');
  const spice = await fact('menu', 'The dal uses our own spice mix: cumin, turmeric, chilli and coriander.', 'Recipe card 12');
  const school = await fact('dispatch', 'Ridge School has 14 pupils on its nut-free table.', 'Ridge School order form');

  await look('menu', 'which curry paste can we use and does it contain nuts', 3);
  const paneer = await decide('menu', {
    text: 'Saturday’s main is paneer curry made with Marigold paste.',
    why: 'It has to be safe for the nut-free table, and this paste has no nuts.',
    restsOn: [paste.id],
  });
  const dal = await decide('menu', {
    text: 'Saturday’s side is dal with our own spice mix.',
    why: 'All four spices are in stock.', restsOn: [spice.id],
  });
  await look('labels', 'nuts in Saturday’s dishes', 6);
  const label = await decide('labels', {
    text: 'Label the paneer curry “No nuts”.',
    why: 'The only bought-in ingredient is the paste, and it has none.',
    restsOn: [paneer.id, paste.id], done: '60 boxes labelled',
  });
  await decide('labels', {
    text: 'Label the dal “No nuts”.', why: 'The spice mix has none.',
    restsOn: [dal.id, spice.id], done: '60 boxes labelled',
  });
  await look('dispatch', 'what can the nut-free table at Ridge School eat', 6);
  await decide('dispatch', {
    text: 'Send 14 paneer boxes to Ridge School’s nut-free table.',
    why: 'The boxes are labelled “No nuts”.',
    restsOn: [label.id, school.id], done: 'On the van, leaves 11:30',
  });
  await look('buying', 'Marigold curry paste', 5);
  await decide('buying', {
    text: 'Reorder 20 kg of Marigold paste for Tuesday.',
    why: 'Cheapest delivered price.', restsOn: [price.id],
  });
  const lunch = await fact('dispatch', 'Ridge School serves lunch at 12:15 and is 35 minutes away.', 'Ridge School order form');
  await decide('dispatch', {
    text: 'The van leaves at 11:30.', why: 'That is ten minutes to spare.', restsOn: [lunch.id],
  });
  const fruit = await fact('buying', 'Melons and grapes arrive on Friday.', 'Hallam Fruit delivery note');
  await decide('menu', {
    text: 'Saturday’s dessert is fruit salad.', why: 'The fruit will be a day old at most.', restsOn: [fruit.id],
  });

  const recall = await step(notice.recall({
    by: 'buying', target: paste.id,
    reason: 'Marigold changed the recipe in June. The new sheet lists cashew.',
    replacement: 'Marigold curry paste contains cashew.', source: 'Marigold spec sheet, June',
  }));

  // Each agent now works through its own list.
  const cashew = recall.replacement;
  const [menuWork] = (await notice.work({ by: 'menu' })).redo;
  const chana = await fact('menu', 'Chana masala can be made with our own spice mix and no bought-in paste.', 'Recipe card 7');
  const main = await decide('menu', {
    text: 'Saturday’s main is chana masala with our own spice mix.',
    why: 'The paste has cashew, so the paneer curry can’t go to a nut-free table.',
    restsOn: [cashew.id, chana.id, spice.id], replaces: menuWork.id,
  });
  const [labelWork] = (await notice.work({ by: 'labels' })).redo;
  const relabel = await decide('labels', {
    text: 'Pull the 60 paneer labels. Label the chana masala “No nuts”.',
    why: 'The paneer label is wrong, and the new main has no paste.',
    restsOn: [cashew.id, main.id, spice.id], replaces: labelWork.id, done: '60 boxes pulled',
  });
  const [vanWork] = (await notice.work({ by: 'dispatch' })).redo;
  await decide('dispatch', {
    text: 'Take the 14 paneer boxes off the van. Send 14 chana masala boxes.',
    why: 'The label they were sent on has been pulled.',
    restsOn: [relabel.id, school.id], replaces: vanWork.id, done: 'Swapped before 11:30',
  });
  const [order] = (await notice.work({ by: 'buying' })).check;
  await step(notice.keep({
    by: 'buying', target: order.id,
    why: 'The order was made on price. The paste is still fine for dishes labelled “Contains cashew”.',
  }));
}

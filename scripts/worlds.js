// Six small made-up workplaces for measure.js. f: facts. d: [decision, what it rests on].
export const worlds = [
  { name: 'kitchen', f: {
    paste: 'Marigold curry paste contains no nuts.', price: 'Marigold curry paste costs £6.40 a kilo.',
    pupils: 'Ridge School has 14 pupils on its nut-free table.', oven: 'The large oven holds 60 trays.' }, d: {
    main: ['Saturday’s main is paneer curry.', ['paste']], label: ['Print the green allergen stickers.', ['main', 'paste']],
    send: ['Put 14 boxes on the Ridge School van.', ['label', 'pupils']], order: ['Reorder 20 kg on Tuesday.', ['price']],
    shift: ['Cook everything in one batch at 07:00.', ['oven', 'main']], staff: ['Two cooks are enough on Saturday.', ['shift']] } },
  { name: 'school trip', f: {
    tide: 'Low tide at Marsh Bay is at 13:20 on Friday.', coach: 'The coach seats 49.',
    cafe: 'The bay café is closed on Fridays.', path: 'The cliff path is step-free.' }, d: {
    leave: ['Leave school at 10:45.', ['tide']], lunch: ['Everyone brings a packed lunch.', ['cafe']],
    group: ['Take two classes, not three.', ['coach']], walk: ['Walk to the rock pools with the whole group.', ['path', 'tide']],
    aide: ['No extra helper is needed for Sam.', ['walk']], letter: ['Tell parents to collect at 16:30.', ['leave', 'walk']] } },
  { name: 'bike shop', f: {
    recall: 'The Swift 3 fork passed its safety test.', part: 'Brake pads arrive on Wednesday.',
    bench: 'Only one bench has a truing stand.', hire: 'The hire fleet is twelve Swift 3s.' }, d: {
    rent: ['Rent out the full fleet this weekend.', ['recall', 'hire']], promo: ['Run the family weekend offer.', ['rent']],
    wheel: ['Do wheel jobs in the morning only.', ['bench']], call: ['Tell Mrs Okoro her bike is ready on Thursday.', ['part']],
    staff: ['Bring in a third person on Sunday.', ['promo']], stock: ['Order eight more forks for the workshop.', ['recall']] } },
  { name: 'theatre', f: {
    load: 'The lighting bar holds 250 kg.', fire: 'The hall may seat 180 people.',
    cue: 'The lead actor is left-handed.', paint: 'The set paint dries in four hours.' }, d: {
    rig: ['Hang all ten lamps from the front bar.', ['load']], focus: ['Focus the lamps on Monday night.', ['rig']],
    sell: ['Put 180 tickets on sale.', ['fire']], bar: ['Buy wine for a full house.', ['sell']],
    prop: ['Sew the scabbard on the right hip.', ['cue']], call: ['Call the cast for 18:00 on Monday.', ['paint', 'focus']] } },
  { name: 'greenhouse', f: {
    ph: 'Tank B reads pH 6.1.', probe: 'The probe in bay 4 was calibrated on 2 May.',
    frost: 'No frost is forecast this week.', bees: 'The bumblebee hive lasts eight weeks.' }, d: {
    feed: ['Give the tomatoes the standard feed.', ['ph']], skip: ['Leave out the acid dose until Monday.', ['ph', 'probe']],
    vent: ['Keep the roof vents open overnight.', ['frost']], move: ['Move the seedlings out on Thursday.', ['frost', 'vent']],
    pick: ['Promise the market 80 kg on the 20th.', ['feed']], hive: ['Buy the next hive in July.', ['bees']] } },
  { name: 'software team', f: {
    lib: 'Version 4 of the date library handles leap seconds.', load: 'Peak traffic is 900 requests a second.',
    owner: 'Priya owns the billing service.', region: 'Customer data stays in Frankfurt.' }, d: {
    drop: ['Delete our own clock correction code.', ['lib']], ship: ['Release the scheduler on Tuesday.', ['drop']],
    size: ['Run three servers.', ['load']], cost: ['Cut the hosting budget by a third.', ['size']],
    page: ['Send invoice alerts to Priya.', ['owner']], backup: ['Keep backups in the same region.', ['region']] } },
];

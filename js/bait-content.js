// What common KZN fish take, and where and when to find them. Plain angling
// lore, not regulation. limit names the matching row in limits-content.js.

export const BAITS = Object.freeze([
  {
    fish: 'Shad', limit: 'Shad',
    baits: ['Sardine fillet on a short wire trace', 'Spoons', 'Small plugs'],
    where: 'Surf zone and river mouths, often in shoals.',
    when: 'Winter, June to September, around the sardine run. Closed October and November.',
  },
  {
    fish: 'Garrick', limit: 'Garrick',
    baits: ['Live mullet or shad', 'Surface plugs and poppers'],
    where: 'River mouths and backline gullies, chasing baitfish.',
    when: 'Winter with the sardine run, and summer at estuary mouths.',
  },
  {
    fish: 'Kob', limit: 'Kob, shore and estuary',
    baits: ['Live mullet', 'Fresh fish fillet', 'Squid heads', 'Cracker shrimp'],
    where: 'Deep holes and river mouths, best in dirty water after rain.',
    when: 'Summer, and at night or in low light.',
  },
  {
    fish: 'Spotted grunter', limit: 'Spotted grunter',
    baits: ['Sand prawn', 'Mud prawn', 'Cracker shrimp', 'Bloodworm'],
    where: 'Estuary sand and mud banks, feeding on the pushing tide.',
    when: 'Summer, from spring into autumn.',
  },
  {
    fish: 'Blacktail', limit: 'Blacktail',
    baits: ['Prawn', 'Redbait', 'Mussel', 'Bread'],
    where: 'Rocky gullies and around ledges.',
    when: 'All year.',
  },
  {
    fish: 'Bronze bream', limit: 'Bronze bream',
    baits: ['Redbait', 'Prawn', 'Seaweed'],
    where: 'White water over rocky reef.',
    when: 'Summer and autumn, in rough water.',
  },
  {
    fish: 'White musselcracker', limit: 'White musselcracker',
    baits: ['Crab', 'Redbait', 'Mussel', 'Octopus'],
    where: 'Rocky gullies close in, in the wash.',
    when: 'All year, best in winter and spring.',
  },
  {
    fish: 'Natal stumpnose', limit: 'Natal stumpnose',
    baits: ['Crab', 'Prawn', 'Mussel', 'Squid'],
    where: 'Estuaries and harbours, near structure.',
    when: 'All year.',
  },
  {
    fish: 'River bream', limit: 'River bream',
    baits: ['Sand prawn', 'Mud prawn', 'Worm'],
    where: 'Estuaries, around rocks, jetties and mangroves.',
    when: 'All year.',
  },
  {
    fish: 'Pompano', limit: 'Pompano',
    baits: ['Mole crab (sea lice)', 'White mussel'],
    where: 'Sandy surf, in the shallow wash.',
    when: 'Summer.',
  },
  {
    fish: 'Kingfish', limit: 'Kingfish',
    baits: ['Live bait', 'Spoons', 'Poppers', 'Plugs'],
    where: 'Rock ledges, piers and river mouths.',
    when: 'Summer, in warm clean water.',
  },
  {
    fish: 'Rock salmon', limit: 'Rock salmon',
    baits: ['Live mullet', 'Crab', 'Fish fillet'],
    where: 'Estuaries and mangrove channels, near cover.',
    when: 'Summer, best at night.',
  },
  {
    fish: 'Stonebream', limit: 'Stonebream',
    baits: ['Redbait', 'Seaweed'],
    where: 'Rocky shore in the white water.',
    when: 'All year.',
  },
  {
    fish: 'Zebra', limit: 'Zebra',
    baits: ['Prawn', 'Redbait', 'Mussel'],
    where: 'Rocky gullies and reef edges.',
    when: 'All year.',
  },
]);

export const BAIT_RULES = Object.freeze([
  'Collecting bait needs a recreational permit too.',
  'No collecting bait between sunset and sunrise.',
  'Daily limits include 50 sand or mud prawn, 30 mussels, 30 mole crabs, 5 bloodworm and 2 kg of redbait out of the shell.',
]);

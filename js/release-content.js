// Fish anglers hook but do not eat. status is the IUCN Red List category,
// shown only where it is a strong reason to let the fish go.

export const RELEASE_GROUPS = Object.freeze([
  { key: 'shark', title: 'Sharks' },
  { key: 'ray', title: 'Rays and guitarfish' },
  { key: 'other', title: 'Handle with care' },
]);

export const RELEASE = Object.freeze([
  {
    name: 'Ragged-tooth shark', aka: 'Raggie, sand tiger', sci: 'Carcharias taurus', group: 'shark',
    status: 'Critically endangered',
    id: 'Brown with dark spots, a pointed snout and long, ragged teeth that show with its mouth shut.',
    handle: 'Keep it in the water if you can. Cut the trace near the hook rather than dig it out.',
  },
  {
    name: 'Bronze whaler', aka: 'Copper shark', sci: 'Carcharhinus brachyurus', group: 'shark',
    status: 'Vulnerable',
    id: 'Bronze to grey back, white belly and no ridge between the two back fins.',
    handle: 'Strong and quick to turn. Hold it by the tail and behind the head, never near the mouth.',
  },
  {
    name: 'Dusky shark', aka: '', sci: 'Carcharhinus obscurus', group: 'shark',
    status: 'Endangered',
    id: 'Grey with a low ridge between the back fins. Young ones are common in the surf.',
    handle: 'Unhook it fast and swim it head first into the waves until it kicks away.',
  },
  {
    name: 'Scalloped hammerhead', aka: '', sci: 'Sphyrna lewini', group: 'shark',
    status: 'Critically endangered',
    id: 'Hammer-shaped head with a notch in the middle of its front edge.',
    handle: 'Tires and dies easily. Release it quickly and keep it out of the air.',
  },
  {
    name: 'Giant guitarfish', aka: 'Sand shark, white-spotted wedgefish', sci: 'Rhynchobatus djiddensis', group: 'ray',
    status: 'Critically endangered',
    id: 'Shark-like body with a flat, pointed snout and white spots on a brown back.',
    handle: 'Support its body. Never lift it by the snout or the gill slits.',
  },
  {
    name: 'Lesser guitarfish', aka: 'Sand shark, sand skate', sci: 'Acroteriobatus annulatus', group: 'ray',
    status: '',
    id: 'Small and flat in front, with a long tail. Sandy brown with darker rings.',
    handle: 'Harmless. Wet your hands, unhook it and slide it back.',
  },
  {
    name: 'Blue stingray', aka: '', sci: 'Dasyatis chrysonota', group: 'ray',
    status: '',
    id: 'Round, flat and brown with blue markings. A sharp barb sits on top of the tail.',
    handle: 'Stay clear of the tail. Pin it with a wet towel and cut the line if the hook is deep.',
  },
  {
    name: 'Honeycomb stingray', aka: 'Leopard whipray', sci: 'Himantura uarnak', group: 'ray',
    status: '',
    id: 'Large, with a honeycomb or leopard pattern and a long whip tail with a barb.',
    handle: 'Can weigh more than a person. Cut the line close to the hook rather than land it.',
  },
  {
    name: 'Spotted eagle ray', aka: '', sci: 'Aetobatus ocellatus', group: 'ray',
    status: '',
    id: 'Diamond-shaped wings, a dark back with white spots and a duck-like snout.',
    handle: 'Has barbs at the base of its tail. Keep clear of the tail while you unhook it.',
  },
  {
    name: 'Bull ray', aka: 'Duckbill ray', sci: 'Aetomylaeus bovinus', group: 'ray',
    status: 'Critically endangered',
    id: 'Like an eagle ray but plain brown, with a rounded snout.',
    handle: 'Mind the barb near the tail. Release it in the water.',
  },
  {
    name: 'Blackspotted electric ray', aka: 'Torpedo ray', sci: 'Torpedo fuscomaculata', group: 'ray',
    status: '',
    id: 'Round, soft body with a short, thick tail and dark spots.',
    handle: 'Gives a strong electric shock. Do not touch it. Cut the line.',
  },
  {
    name: 'Evileye blaasop', aka: 'Puffer, toby', sci: 'Amblyrhynchotes honckenii', group: 'other',
    status: '',
    id: 'Puffs up when caught. Big green eyes and a beak of fused teeth.',
    handle: 'Poisonous: never eat it or feed it to pets. Its beak bites through line and fingers.',
  },
  {
    name: 'White sea catfish', aka: 'Sea barbel', sci: 'Galeichthys feliceps', group: 'other',
    status: '',
    id: 'Silver-grey with whiskers around the mouth.',
    handle: 'The spines on its back and side fins sting badly. Hold it from behind those spines.',
  },
  {
    name: 'Moray eel', aka: '', sci: 'Gymnothorax favagineus', group: 'other',
    status: '',
    id: 'Long, scaleless eel with a mouth full of sharp teeth. Caught off rocks.',
    handle: 'Bites hard and holds on. Do not put a hand near its head. Cut the line.',
  },
]);

export const RELEASE_TIPS = Object.freeze([
  'If a sting barb goes in, soak the wound in water as hot as you can stand and see a doctor.',
  'Wet hands or a wet towel protect the slime that keeps a fish healthy.',
  'Circle hooks catch in the mouth, so they are easier to remove.',
  'If a hook is deep, cut the line close to the mouth. It does less harm than pulling it out.',
]);

// What is going on in a place right now: the line under its name on the place bar (2026-11-28, after the reference video:
// "The drums are warming up" → "Kotoko training on the pitch" → "Kebab smoke at the gate"). A few short lines per kind of place, each with a small icon;
// the bar shows one and moves on every few seconds. Pure words: no numbers stated as facts, nothing that needs to be true of this very minute.
// Before this the line listed two pieces of furniture ("a floor fan standing by, a mop stuck in a bucket"), which said nothing about the place.

export type Moment = [icon: string, text: string];
/** By the room's kind, or "kind/variant" for a place that has its own (looked up first) */
export const MOMENTS: Record<string, Moment[]> = {
  'arena/raptors': [['🏀', 'Free throws at the far basket'], ['📣', 'A chant of Let’s go Raptors from the red seats'], ['⏱️', 'The shot clock resets to 24']],
  'arena/ballpark': [['⚾', 'Blue Jays taking batting practice'], ['🌭', 'Hot dogs on the grill by the gate'], ['📣', 'The crowd is warming up the chant'], ['🏟️', 'The roof is open tonight']],
  'arena/ski': [['⛷️', 'Skiers coming down the run'], ['🚡', 'The chairlift is turning'], ['🔥', 'People warming up at the fire pit'], ['❄️', 'Fresh snow on the hill']],
  'arena/hill': [['🌺', 'A row of orchids beside the path'], ['🌴', 'Palm fronds under the glass roof'], ['🌵', 'New growth in the cactus bed'], ['🌸', 'Seasonal flowers in bloom']],
  'arena/bluffs': [['🌊', 'Waves breaking under the cliffs'], ['🔭', 'Someone at the binoculars'], ['🕊️', 'Gulls riding the wind'], ['⛵', 'Sails far out on the lake']],
  'arena/caledon': [['🥾', 'Hikers setting off up the trail'], ['🍁', 'The maples are turning red'], ['🐿️', 'A chipmunk by the picnic table'], ['🧺', 'A picnic on the grass']],
  'arena/rouge': [['🛶', 'Canoes coming back up the creek'], ['🍂', 'Leaves floating under the bridge'], ['🐟', 'Salmon in the shallows'], ['🌼', 'Wildflowers along the path']],
  'arena/camp': [['⛺', 'Tents going up on the sand'], ['🔥', 'The campfire is lit'], ['🛶', 'Kayaks out on the lake'], ['🏐', 'A beach ball going round']],
  'arena/marina': [['⛵', 'A sailboat tying up at the dock'], ['🎣', 'Lines in the water off the pier'], ['🕊️', 'Gulls waiting for scraps'], ['🦞', 'Traps stacked by the shop']],
  'arena/zoo': [['🦒', 'The giraffes are at the fence'], ['🐘', 'The elephant is having a drink'], ['🚃', 'The Zoomobile is going by'], ['🍦', 'A lineup at the ice cream cart']],
  'arena/wonder': [['🎠', 'The carousel is turning'], ['🎢', 'Screams from the coaster'], ['🎈', 'A balloon got away'], ['🍰', 'Funnel cake fresh off the fryer']],
  'arena/gallery': [['🖼️', 'People in front of the paintings'], ['🌲', 'Wind in the pines'], ['🎨', 'Someone sketching at the easel'], ['🍂', 'Leaves coming down on the path']],  'arena/cathedral': [['🔔', 'The big bell is ringing the hour'], ['🕯️', 'Candles lit at the stand'], ['☀️', 'Sun on the gold domes'], ['🕊️', 'Pigeons on the steps']],
  'arena/pits': [['🏀', 'A pickup game going to eleven'], ['⚾', 'A catch going by the backstop'], ['🍦', 'The ice cream cart has a lineup'], ['🌳', 'People watching from the grass slope']],
  'lobby/cntower': [['🌆', 'The whole city is laid out below'], ['🔭', 'Someone found their street in the telescope'], ['😬', 'A kid daring a parent onto the glass floor'], ['⛴️', 'The island ferry is crossing the harbour']],
  'class/lecture': [['🎓', 'A class is being taught out on the lawn'], ['🥏', 'A frisbee going back and forth on Front Campus'], ['🏛️', 'A tour group at the door of University College'], ['📚', 'Midterms next week: every reading table is taken'], ['🍁', 'The maples have turned']],
  'museum/castle': [['🏰', 'A tour group is climbing the tower stairs'], ['🎹', 'The pipe organ is playing in the Great Hall'], ['📸', 'Wedding photos on the grand staircase']],
  'pier/lookout': [['⛵', 'Sailboats tacking out past the breakwater'], ['🌅', 'The light is going gold over the lake'], ['🚲', 'Rental bikes rattling along the boardwalk']],
  'pier/dock': [['🚢', 'The harbour cruise is boarding'], ['🎟️', 'A lineup at the ticket booth'], ['🕊️', 'Gulls arguing over a dropped fry']],
  'pier/beach': [['🏐', 'A volleyball game in the sand'], ['🏊', 'Somebody brave is in the lake'], ['🛟', 'The lifeguard is watching the swimmers'], ['🌬️', 'A cool wind coming in off the water']],
  'market/veg': [['🥓', 'Peameal bacon sizzling on the flat-top'], ['🧀', 'A cheese stall handing out samples'], ['🛒', 'Saturday regulars with their own bags']],
  'market/fish': [['🐟', 'The morning catch is going onto the ice'], ['🦞', 'Lobsters waving from the tank'], ['🔪', 'A fishmonger filleting at speed'], ['🧊', 'Fresh ice being shovelled over the tables']],
  'market/gold': [['💍', 'A couple choosing wedding bangles'], ['⚖️', 'Gold being weighed to the gram'], ['✨', 'The display cases are blazing under the lights']],
  'market/seg': [['📱', 'Buyers haggling over phone cases'], ['🧋', 'A lineup at the bubble tea counter'], ['🛍️', 'Every aisle is shoulder to shoulder'], ['🔧', 'A screen being replaced while you wait']],
  'hall/airport': [['🛫', 'Now boarding: a flight is being called'], ['🧳', 'Suitcases rolling to the bag drop'], ['🕐', 'The departures board just flipped'], ['😴', 'Someone asleep across three chairs']],
  'hall/luohu': [['🚆', 'The GO train to the lakeshore is boarding'], ['🕰️', 'Commuters crossing the Great Hall'], ['📢', 'A platform change is being announced'], ['☕', 'A lineup for coffee before the train']],
  'hall/jobs': [['📋', 'New postings just went up on the board'], ['🤝', 'An interview is going on at the back table'], ['✍️', 'Someone polishing a résumé']],
  'eatery/steam': [['🥟', 'Momos coming out of the steamer'], ['🌶️', 'The hot sauce is not for beginners'], ['🧾', 'Takeout orders stacking up by the till']],
  'eatery/bbq': [['🔥', 'Kebabs turning on the grill'], ['🫓', 'Fresh naan out of the tandoor'], ['🍛', 'A big family sharing five curries']],
  'eatery/chaa': [['🥧', 'A slice of pie going past on a plate'], ['☕', 'Bottomless coffee being topped up'], ['🍳', 'All-day breakfast on the flat-top']],
  'cafe/art': [['☕', 'A pour-over dripping slowly'], ['🖼️', 'New prints hung on the brick wall'], ['💻', 'Someone writing a screenplay in the corner']],
  'cafe/tea': [['🧋', 'Tapioca being scooped by the ladle'], ['🧊', 'Half sugar, less ice: the standard order'], ['📱', 'Order numbers flashing on the screen']],
  'cafe/dessert': [['🍧', 'A tower of shaved ice going to table four'], ['🍡', 'Sweet soup simmering at the back'], ['🫖', 'A pot of tea between old friends']],
  'pier': [['🎣', 'Someone just got a bite'], ['🌊', 'The lake is calm tonight'], ['🪣', 'A bucket with two perch in it']],
  gym: [['🏋️', 'Someone just hit a new personal best'], ['🎧', 'The playlist is turned up tonight'], ['🚿', 'A lineup for the showers after class']],
  netbar: [['🎮', 'A ranked match going down to the wire'], ['🥤', 'Energy drinks stacking up by the keyboards'], ['🌙', 'The overnight crowd is settling in']],
  bank: [['🏦', 'The lineup is moving, slowly'], ['🧾', 'A teller counting bills twice'], ['📱', 'Someone learning to e-transfer at the counter']],
  clinic: [['🩺', 'The waiting room is full but calm'], ['💉', 'Flu shot day: sleeves rolled up'], ['📋', 'A nurse calling the next name']],
  mall: [['🛍️', 'The escalators are packed'], ['🧋', 'A lineup at the bubble tea kiosk'], ['🎄', 'Window displays just went up']],
  hotel: [['🧳', 'An airport shuttle just unloaded'], ['🛎️', 'The front desk bell keeps ringing'], ['🥐', 'Breakfast is laid out by the lobby']],
  court: [['⚖️', 'A hearing is about to start'], ['🤫', 'Whispers in the public gallery'], ['📁', 'A clerk carrying a stack of files']],
  office: [['💼', 'Stand-up is running long again'], ['☕', 'The coffee machine has a lineup'], ['⌨️', 'Heads down before the deadline']],
  eatery: [['🍜', 'Steam rolling out of the kitchen'], ['🧾', 'Every table is full, takeout piling up'], ['🔥', 'The wok is flaring at the back'], ['🥢', 'A big family sharing one round table']],
  cafe: [['☕', 'The espresso machine is hissing'], ['💻', 'Laptops at every window seat'], ['🥐', 'The last croissants are going fast']],
  shop: [['🛒', 'The till keeps beeping'], ['📦', 'New stock is being shelved'], ['🧊', 'Someone staring into the freezer for a while']],
  market: [['📱', 'Buyers haggling at the counters'], ['🔧', 'A phone open on the repair bench'], ['🛍️', 'Black bags full of stock going out the door']],
  library: [['📚', 'Every reading table is taken'], ['🤫', 'Quiet enough to hear pages turn'], ['🖨️', 'The printer is jammed again']],
  class: [['✏️', 'Night class is in full swing'], ['🙋', 'Hands up at the back'], ['📝', 'A quiz being handed out']],
  factory: [['🏭', 'The line is running at full speed'], ['📦', 'Pallets stacking up at the dock'], ['🔔', 'The shift bell is about to go']],
  salon: [['💈', 'Clippers buzzing, gossip flowing'], ['🪞', 'Someone going for a big change'], ['🧴', 'A lineup at the shampoo bed']],
  ktv: [['🎤', 'Someone is belting out a ballad'], ['🎶', 'The next song is already queued'], ['🍻', 'A round of drinks just arrived']],
  bar: [['🍺', 'The patio heaters are on'], ['🎸', 'The band is tuning up'], ['🏒', 'The game is on every screen']],
  mahjong: [['🀄', 'Tiles clacking at every table'], ['🍵', 'A fresh pot of tea going round'], ['😤', 'Somebody is one tile away']],
  depot: [['📦', 'Parcels piled to the ceiling'], ['🛵', 'Couriers in and out the door'], ['🧾', 'A lineup at the pickup counter']],
  hall: [['🎫', 'Now serving the next number'], ['🪑', 'Every waiting chair is taken'], ['📄', 'Someone filling in the form a third time']],
  studio: [['🎨', 'Wet paint on three easels'], ['🖼️', 'A visitor choosing between two canvases'], ['☕', 'Brushes soaking, tea steeping']],
  workshop: [['🔧', 'Something is in pieces on the bench'], ['⚡', 'A soldering iron smoking away'], ['📦', 'Parts just came in']],
  showroom: [['🚗', 'A family circling the SUV'], ['🔑', 'Somebody is picking up their keys'], ['🧮', 'A sales rep working out a trade-in']],
  pet: [['🐶', 'Puppies piled up asleep'], ['🐟', 'The fish tanks are glowing'], ['🐱', 'A cat watching everyone from the top shelf']],
  inn: [['🛏️', 'Fresh sheets on the line'], ['🧳', 'Weekend guests checking in'], ['☕', 'Coffee on in the front room']],
  dorm: [['🍜', 'Instant noodles on the hot plate'], ['🎧', 'Someone studying with headphones on'], ['🧺', 'Laundry day for the whole floor']],
  temple: [['🕯️', 'Candles lit along the aisle'], ['🎶', 'The choir is rehearsing'], ['🙏', 'A quiet moment before the service']],
  museum: [['🖼️', 'A school group on a guided tour'], ['🤫', 'Footsteps echo in the gallery'], ['📸', 'No flash, please']],
  control: [['🖥️', 'All green on the big board'], ['📟', 'A routine alarm, already cleared'], ['☕', 'Night shift on its second coffee']],
  home: [['🛋️', 'The kettle just clicked off'], ['📺', 'The game is on in the background'], ['🍳', 'Something good on the stove']],
  lobby: [['🛗', 'The elevators are busy'], ['📬', 'Parcels waiting at the front desk'], ['🪴', 'The lobby plants just got watered']],
  bath: [['♨️', 'Steam rising off the hot pool'], ['🧖', 'The sauna is full'], ['🍊', 'Cold drinks in the lounge']],
  garage: [['🔩', 'A car is up on the lift'], ['🛞', 'Winter tires going on all day'], ['🧰', 'Somebody hunting for the 10 mm socket']],
  cinema: [['🍿', 'Popcorn fresh out of the kettle'], ['🎬', 'The trailers are starting'], ['🎟️', 'A lineup for the late show']],
  arena: [['🏀', 'A pickup game at half court'], ['🏓', 'Ping-pong going back and forth'], ['👟', 'Sneakers squeaking on the floor']],
  metro: [['🚆', 'The train is pulling in'], ['📢', 'Please stand clear of the doors'], ['🎫', 'Fare gates beeping through the rush']],
  nightmkt: [['🔥', 'Skewers turning over the coals'], ['🧋', 'A lineup for bubble tea'], ['🎶', 'Music from three stalls at once'], ['🏮', 'The lanterns just came on']],
};
/** The moments of a room: its own variant's first, else its kind's; a quiet default if neither is written */
export function momentsOf(kind: string, v = ''): Moment[] {
  return (v && Object.hasOwn(MOMENTS, kind + '/' + v) ? MOMENTS[kind + '/' + v] : Object.hasOwn(MOMENTS, kind) ? MOMENTS[kind] : null) || [['✨', 'A quiet moment']];
}
/** How long one line stays (ms) */
export const MOMENT_MS = 6000;
/** Which line shows at this moment: everyone in the same place sees the same one (it follows the clock), and each place starts on a different line */
export function momentAt(kind: string, v: string, ms: number): Moment {
  const list = momentsOf(kind, v); let salt = 0; for (const ch of kind + v) salt = (salt * 31 + ch.charCodeAt(0)) % 9973;
  return list[(Math.floor(ms / MOMENT_MS) + salt) % list.length];
}

import { MOTORCYCLE_IDS } from './motorcycles';
// 屋里能做的事：哪种家具能做什么（跑步机跑十分钟、点歌台点一首、沙发坐一会儿、绿植浇点水……），做的时候人站在哪、能不能真的坐上去，玩家自己平常站在哪块空地上。
// 屋子的图纸一行不改：这张表按家具现成的名字（venueRooms.ts 里 Item.n 的那个字）去认，只读图纸，不往里加任何东西，所以 venues.test.ts 那套严格检查不受影响。
// 纯数据加纯算术，不碰 three、浏览器、store.ts：真正扣钱、过时间、改需求的是 roomDo.ts，画小标和小人的是 RoomSpots.tsx。
// 算出来的点只由图纸决定（和配色、和谁在算、和用的是哪种浏览器都无关），同一栋楼里的人拿到的是同一批点、同一个编号。测试见 roomUse.test.ts。
import type { Need, Skill } from './data';
import { boxOf, footOf, type Hold, type Item, type Pose, type RoomPlan, type Stand } from './venueRooms';

export interface Thing {
  /** 家具的名字，就是 venueRooms.ts 里 Item.n 的那个字 */ n: string;
  /** 按钮上的字，比如「🏃 跑十分钟」 */ icon: string; label: string;
  cost: number; mins: number;
  need?: Partial<Record<Need, number>>; skill?: [Skill, number];
  /** 做的时候的姿势、手里拿的东西（都是现成的） */ pose?: Pose; hold?: Hold;
  /** 做完说的一句，轮着来 */ say: string[];
  /** 不用上面的数字，直接做 ACTS 里这件事（钱按 actCost） */ act?: string;
  /** 交给别的文件处理（钓鱼、登机牌、安检、登机），见 roomDo.ts 的 onRun */ run?: string;
  /** 正在做的那几秒按钮上写什么（「正在跑……」）。label 前面加“正在”不通的就不写，界面统一写「稍等……」 */ ing?: string;
  /** 试衣服：做的时候自己的上衣换一个颜色 30 秒（只是看着换了，形象不改） */ tryOn?: boolean;
  /** 一间屋里这件事最多排几处：不写是 2；“坐一会儿”是 1（一屋子椅子不能把别的事都挤掉） */ max?: number;
}
/** 一个能用的点。c 是那件家具占地的中心，top 是它有多高（小标浮在 c 的上方）；at 是人站的点，ry 是站在那儿面朝家具的方向；seat 是能真的坐上去 / 站上去的现成位置（没有就没有） */
export interface Spot { i: number; thing: Thing; at: [number, number]; ry: number; top: number; c: [number, number]; seat?: Stand }

const each = (names: string[], t: Omit<Thing, 'n'>): Thing[] => names.map((n) => ({ ...t, n }));
const WATER: Omit<Thing, 'n'> = { icon: '🥤', label: 'Buy water', cost: 4, mins: 2, need: { hunger: 3, energy: 1 }, hold: 'cup', say: ['Ice cold. Half the bottle gone in one gulp.', 'Tap, beep, four bucks.'] };
const FISH: Omit<Thing, 'n'> = { icon: '🐟', label: 'Watch the fish', cost: 0, mins: 5, need: { fun: 1 }, pose: 'Idle', ing: 'Watching the fish…', say: ['One presses up to the glass and stares at you. You stare back.', 'You count up to seven, then they all scramble again.'] };
const BOOK: Omit<Thing, 'n'> = { icon: '📖', label: 'Flip a few pages', cost: 0, mins: 10, need: { fun: 3 }, pose: 'Idle', ing: 'Reading…', say: ['Read two pages, remembered one line. Good enough.', 'Pulled one out, then carefully put it back.'] };
const TRY: Omit<Thing, 'n'> = { icon: '👕', label: 'Try one on', cost: 0, mins: 8, need: { fun: 2 }, pose: 'Idle', tryOn: true, ing: 'Trying it on…', say: ['Fits not bad. The price on the tag, not so much.', 'One spin in front of the mirror: maybe after next payday.'] };
const SIT: Omit<Thing, 'n'> = { icon: '🪑', label: 'Sit a while', cost: 0, mins: 15, need: { energy: 2, fun: 1 }, pose: 'Sitting', max: 1, ing: 'Resting…', say: ['You sit down. Your legs finally feel like your own again.', 'Zoned out for a bit. Nobody rushed you.'] };
const PLANT: Omit<Thing, 'n'> = { icon: '🪴', label: 'Water it', cost: 0, mins: 4, need: { fun: 1 }, pose: 'Idle', ing: 'Watering…', say: ['There was dust on the leaves, so you wiped it off.', 'It looks a little taller than last time.'] };
/* 第二批的两档（规格 1.5）：看一看 = 免费 · 5 分钟 · 娱乐 +1；上手 = 免费 · 8 分钟 · 娱乐 +2。站在旁边做，不占别人的座 */
const LOOK = (icon: string, label: string, ing: string, say: string[], hold?: Hold): Omit<Thing, 'n'> => ({ icon, label, cost: 0, mins: 5, need: { fun: 1 }, pose: 'Idle', ...(hold ? { hold } : {}), ing, say });
const HANDS = (icon: string, label: string, ing: string, say: string[]): Omit<Thing, 'n'> => ({ icon, label, cost: 0, mins: 8, need: { fun: 2 }, pose: 'Idle', ing, say });

/**
 * 哪种屋子里的哪件家具能做什么。键是屋子的种类，或者「种类/变体」。
 * 数字守六条规矩（roomUse.test.ts 逐件查，以后加家具也得过）：是“一口”不是一顿（涨的需求加起来不超过 6 点）；比卡上的事弱；不花钱的事涨精力不比回家睡觉快；
 * 涨饱腹的一定花钱；涨技能的一定花钱、而且不比这间屋子卡上那件事快；每句话 6–40 个字。有了这几条，不用加冷却，也不用加存档字段。
 * 第一批（规格 1.4）、第二批（规格 1.5），加上机场四间和钓台的行（规格 3.4、2.3）：每间屋子至少有一件事可做。
 */
export const ROOM_USE: Record<string, Thing[]> = {
  'lobby/cntower': each(['telescope'],{...LOOK('🔭','Look over the lake','Looking out…',['You find the islands first, then the tiny ferry crossing the harbour.']),max:1}),
  'arena/ballpark': each(['scoreboard'],{...LOOK('⚾','Check the inning','Reading scores…',['Two outs. The people behind the dugout stand up for the next pitch.']),max:1}),
  'arena/pits': each(['backstop'],LOOK('⚾','Watch from the fence','Watching play…',['From behind the mesh you can see the catcher signal the next pitch.'])),
  'arena/nathan': [
    {n:'TORONTO sign',icon:'📷',label:'Share a square photo',run:'nathanPhoto',cost:0,mins:0,max:1,say:[]},
    {n:'reflecting pool',icon:'📍',label:'Meet other players',run:'nathanMeet',cost:0,mins:0,max:1,say:[]},
  ],
  'arena/celebration': [
    {n:'meeting post',icon:'📍',label:'Meet a friend',run:'squareMeet',cost:0,mins:0,max:1,say:[]},
    {n:'festival stage',icon:'📷',label:'Take a square photo',run:'squarePhoto',cost:0,mins:0,max:1,say:[]},
  ],
  'arena/velodrome': [
    {n:'start console',icon:'🚴',label:'Ride a flying lap',run:'miltonLap',cost:0,mins:0,max:1,say:[]},
    ...each(['grandstand row'],LOOK('⏱️','Watch the track','Watching the track…',['The line climbs the turns and drops again along the straight.'])),
  ],
  'museum/motor': [
    {n:'Galt Gas-Electric',icon:'🚘',label:'Inspect the Galt',run:'exhibitGalt',cost:0,mins:0,max:1,say:[]},
    {n:'McLaughlin Special',icon:'🏎️',label:'Inspect the Special',run:'exhibitSpecial',cost:0,mins:0,max:1,say:[]},
    {n:'Bricklin SV-1',icon:'🚗',label:'Inspect the Bricklin',run:'exhibitBricklin',cost:0,mins:0,max:1,say:[]},
  ],
  'lobby/casino': [
    { n:'blackjack table',icon:'🂡',label:'Play blackjack',run:'practice21',cost:0,mins:0,max:1,ing:'Dealing cards…',say:[] },
    { n:'roulette table',icon:'🎡',label:'Tour the floor',act:'u_woodtour',cost:0,mins:15,max:1,say:['The host shows you the red and black pockets on the wheel.'] },
    ...each(['theatre marquee'], LOOK('🎟️','Check the marquee','Reading the board…',['The theatre doors are beside the gaming floor. Your friends can meet you here.'])),
  ],
  'pier/niagara': [
    ...each(['brink viewer'], LOOK('🔭','Watch the falls','At the viewer…',['The mist parts and you see the whitewater hit the river below.'])),
    ...each(['gorge interpretation panel'], LOOK('🗺️','Read the gorge panel','Reading the panel…',['Beyond this limestone ledge the river runs through the gorge to Lake Ontario.'])),
  ],
  'pier/lookout': each(['trail map board'],LOOK('🗺️','Trace the waterfront','Reading map…',['The wooden WaveDeck is just along the water from the harbour.'])),
  'pier/dock': each(['departure board'],LOOK('🛥️','Check departures','Reading board…',['You match the boat at the gangway to the next departure.'])),
  'pier/beach': each(['volleyball net'],HANDS('🏐','Practice a serve','Serving…',['You toss the ball overhead and send it just over the net.'])),
  'museum/castle': each(['pipe organ'],LOOK('🎹','Inspect the organ','Looking closer…',['The tallest pipes climb past the carved wooden surround.'])),
  'class/lecture': each(['University College'],LOOK('🏛️','Study the stonework','Looking closer…',['Three rings of carved stone frame the old wooden doors.'])),
  'arena/hill': [
    ...each(['plant guide'],{icon:'🌿',label:'Walk the collections',cost:0,mins:20,act:'u_fenghuang',say:['The flower beds give way to palms and then to cacti.']}),
    ...each(['cactus collection'],LOOK('🌵','Look for new growth','Looking closer…',['The newest pads are lighter green than the older branches.'])),
  ],
  'bar/rebel': [
    { n:'dance floor rail',icon:'💃',label:'Hit the dance floor',act:'u_dancefloor',cost:0,mins:20,pose:'Jump',say:['The crowd finds the beat under the rings.'] },
    { n:'DJ booth',icon:'🎧',label:'Request a track',act:'u_djrequest',cost:0,mins:10,say:['The DJ leans over to hear your request.'] },
  ],
  'arena/ballroom': [
    { n:'ball return',icon:'🎳',label:'Bowl a frame',act:'u_tenpin',cost:8,mins:15,max:1,say:['Your ball rolls back through the return.'] },
    { n:'tufted leather sofa',icon:'🛋️',label:'Watch the lanes',act:'u_watchlane',cost:0,mins:10,max:1,say:['You watch the pins from the sofa.'] },
  ],
  'cinema/comedy': [
    { n:'cabaret table',icon:'🎭',label:'Catch a set',act:'u_comedyset',cost:10,mins:30,max:1,pose:'Clapping',say:['The front row laughs first.'] },
    { n:'open-mic sign-up',icon:'🎙️',label:'Try the open mic',act:'u_trymic',cost:0,mins:10,hold:'mic',say:['You jot your name down for a spot.'] },
  ],
  gym: each(['treadmill'], { icon: '🏃', label: 'Run 10 min', cost: 3, mins: 10, need: { fun: 2, energy: -4, hygiene: -3 }, skill: ['fit', 0.04], pose: 'Run', ing: 'Running…', say: ['Ran ten minutes. Bumped the incline to 3 and started gasping.', 'The person beside you has already done five K. You pretend not to notice.'] }),
  netbar: [...each(['computer station'], { icon: '🎮', label: 'Play a round', cost: 3, mins: 20, need: { fun: 6 }, pose: 'Sitting', ing: 'Playing…', say: ['Started a match. A teammate said "stay calm", then went down first.', 'You won. Too bad nobody saw.'] }), ...each(['drink cooler'], WATER)],
  ktv: each(['karaoke console'], { icon: '🎤', label: 'Pick a song', cost: 5, mins: 6, need: { fun: 3, social: 2 }, hold: 'mic', ing: 'Singing…', say: ['You hit the chorus of "Livin\' on a Prayer" and someone in the next room belts along.', 'Halfway through skipping the song, a friend grabs your hand.'] }),
  mall: each(['mannequin'], TRY),
  'shop/clothes': each(['mannequin', 'clothing rack'], TRY),
  eatery: [...each(['drink cooler'], WATER), ...each(['fish tank'], FISH)],
  shop: each(['drink fridge', 'freezer case'], WATER),
  pet: each(['fish tank'], FISH),
  /* 电子市场、手机城的维修台（第二批）：海鲜、菜市场没有维修台，只排得上鱼缸 */
  market: [...each(['fish tank'], FISH), ...each(['repair bench'], LOOK('🔧', 'Watch the repair', 'Looking on…', ['One blast of the heat gun and the screen lifts right off, like a magic trick.']))],
  arena: each(['ping pong table'], { icon: '🏓', label: 'Hit a few balls', cost: 0, mins: 10, need: { fun: 3, energy: -3 }, hold: 'racket', ing: 'Rallying…', say: ['Two serves. The second clipped the edge, and the other side says it doesn\'t count.', 'You can\'t return the old guy\'s spin. Respect.'] }),
  library: each(['bookshelf'], BOOK),
  cafe: each(['bookshelf'], BOOK),
  mahjong: each(['Community game table'], { icon: '🀄', label: 'Watch a few rounds', cost: 0, mins: 10, need: { fun: 2, social: 1 }, pose: 'Idle', ing: 'Watching the game…', say: ['A neighbour slides over a chair and explains the opening move.', '"Just for fun, no betting, eh." The owner says it again.'] }),
  /* 第二批（规格 1.5）：第一批没盖到的二十几间，每间至少一件。家具名都是图纸里现成的占地家具；话照规格的原话，只有焊板子那句把「烟」换成了「白气」（语言包不许出现烟字） */
  court: each(['public gallery'], { icon: '⚖️', label: 'Sit in 10 min', cost: 0, mins: 10, need: { fun: 1 }, pose: 'Sitting', ing: 'Sitting in…', say: ['The gavel comes down and nobody dares to cough.'] }),
  class: each(['classroom desk'], { icon: '📝', label: 'Sit in a while', cost: 0, mins: 10, need: { fun: 1 }, pose: 'Sitting', ing: 'Listening in…', say: ['Sat in the back row for ten minutes and took two lines of notes.'] }),
  factory: [...each(['assembly line'], LOOK('🏭', 'Watch the line', 'Touring…', ['Board after board, not one second of pause.'])), ...each(['robot arm'], LOOK('🦾', 'Watch the robot arms', 'Touring…', ['Four robot arms turn at once and sparks spray across the floor.']))],
  bar: [...each(['bar counter'], {icon:'🍺',label:'Order at the bar',cost:58,mins:90,act:'drink',say:['The bartender reaches across the row of brass taps.']}),...each(['stage'], { icon: '🎵', label: 'Listen to a song', cost: 0, mins: 6, need: { fun: 1 }, pose: 'Idle', hold: 'phone', ing: 'Listening…', say: ['The singer hits the chorus and someone up front holds up a phone light.'] })],
  /* 驿站、UPS、大仓库：笼车搭把手（手里抱个箱子），大仓库的传送带看一看 */
  depot: [...each(['roll cage'], { icon: '💪', label: 'Lend a hand', cost: 0, mins: 5, need: { social: 1 }, pose: 'Idle', hold: 'box', ing: 'Lifting…', say: ['Helped the clerk lift two big boxes onto the shelf. He said thanks.'] }), ...each(['conveyor belt'], LOOK('📦', 'Watch the conveyor', 'Touring…', ['The boxes line up and move along, more orderly than rush hour.']))],
  studio: each(['easel'], LOOK('🎨', 'Watch them paint', 'Looking on…', ['A few strokes and there\'s a sunflower standing tall.'])),
  'studio/pottery': each(['pottery wheel'], HANDS('🏺', 'Try the clay', 'Throwing clay…', ['The clay spun crooked. The teacher says: crooked is still yours.'])),
  workshop: each(['workbench'], LOOK('🛠️', 'Watch the soldering', 'Looking on…', ['A wisp of white smoke off the solder, and the light comes on.'])),
  'workshop/drone': each(['test flight cage'], LOOK('🚁', 'Watch a test flight', 'Looking on…', ['The drone hovers in the cage, steady as if nailed to the air.'])),
  dorm: each(['bunk bed'], { icon: '🛏️', label: 'Rest on the bunk', cost: 0, mins: 15, need: { energy: 2 }, pose: 'Sitting', ing: 'Resting…', say: ['The mattress is a bit hard, but you can lie flat.'] }),
  /* 关帝庙、祠堂：敲钟不花钱；功德箱随喜五块（规格的价钱，按钮上只写「随喜」，钱在左下角那一条上写着） */
  temple: [...each(['bell'], { icon: '🔔', label: 'Ring the bell', cost: 0, mins: 4, need: { fun: 1 }, pose: 'Idle', ing: 'Ringing the bell…', say: ['"Dong—" The sound hangs in the air a while before it fades.'] }),
    ...each(['donation box'], { icon: '🙏', label: 'Donate', cost: 5, mins: 2, need: { fun: 2, social: 1 }, pose: 'Idle', say: ['Dropped in five bucks. Didn\'t say what you wished for. You know.'] })],
  control: each(['operator console'], LOOK('🖥️', 'Watch the big screen', 'Touring…', ['A wall of numbers flickering. The shift supervisor doesn\'t even look back.'])),
  metro: each(['route map'], LOOK('🗺️', 'Check the map', 'Reading the map…', ['You count it out: two transfers to get home.'])),
  nightmkt: each(['sidewalk stall'], LOOK('🛍️', 'Crouch for a look', 'Picking…', ['Hair ties, three for a buck. You pick through them forever and buy none.'])),
  'cafe/tea': each(['sandwich board'], LOOK('🏷️', 'See today\'s deal', 'Reading the sign…', ['"Second cup half price." But there\'s only one of you.'])),
  'shop/pharmacy': each(['glass case'], LOOK('💊', 'Look', 'Looking…', ['You look over everything and still only recognize the Tylenol.'])),
  /* the Auto Mall hall (rooms/autoMall.ts, 2026-11-28): walk up to a display car (or the hero on its turntable) and its inspection card opens. AutoMallSheets.tsx registers the run 'carlook'; free, no time */
  'arena/cedarfarm': [
    ...each(['feed trough'], HANDS('🐄', 'Fill the feed trough', 'Filling the trough…', ['The cows lift their heads at the sound of the feed pail.'])),
    ...each(['grooming rail'], HANDS('🐴', 'Brush the horse', 'Brushing the horse…', ['A little dust comes off the chestnut coat. The horse flicks one ear back.'])),
    ...each(['barley sheaf'], {icon:'🌾', label:'Check the barley', cost:0, mins:15, act:'u_barley', ing:'Checking the grain…', say:['The head bends under the weight of the ripe barley grains.']})
  ],
  showroom: each(['Show car', 'Turntable', ...MOTORCYCLE_IDS.map(id => 'Motorcycle ' + id)], { icon: '🔍', label: 'Inspect', cost: 0, mins: 0, pose: 'Idle', run: 'carlook', max: 6, ing: 'Looking it over…', say: [] }),
  'showroom/ebike': each(['E-bike'], HANDS('🛵', 'Hop on and try', 'Trying the bike…', ['Squeezed the brakes, twisted the throttle. Fun even with the power off.'])),
  'hall/jobs': each(['job board'], LOOK('📌', 'Read job postings', 'Reading postings…', ['"Cash daily, day shifts, no experience needed." All three flyers say the same thing.'])),
  'hall/border': each(['self-serve lane'], LOOK('👀', 'Watch people cross', 'Looking on…', ['Beep. The gate opens, and the people behind are already pushing.'])),
  'museum/expo': each(['exhibitor booth'], HANDS('🎪', 'Visit a booth', 'Browsing…', ['The guy at the booth hands you a flyer and a pen.'])),
  'museum/old': each(['millstone'], { icon: '🪨', label: 'Push the millstone', cost: 0, mins: 4, need: { fun: 1 }, pose: 'Idle', ing: 'Pushing the millstone…', say: ['Pushed it half a turn. Heavier than it looks.'] }),
  /* 机场（规格 3.4）。办登机牌、过安检、登机交给机场的流程文件登记的 run（'pass'、'security'、'board'），它们自己说话、自己决定人去哪间屋，所以这里不写话。
     登机就是卡上现成的「飞回老家看爸妈」：带着 act，按钮上的钱、精力门槛跟那件事走（钱不够、太累了照旧拦住，人留在登机口） */
  /* 自助值机机两分钟就办好（规格 3.4 的「10 / 2」）。按钮换个字叫「自助办牌」：同一个按钮在哪儿都得是同一组数字，一间屋里按“做什么”限数靠的就是这个；机场的流程按点上的分钟数过时间 */
  'hall/airport': [...each(['check-in counter'], { icon: '🎫', label: 'Get boarding pass', cost: 0, mins: 10, pose: 'Idle', run: 'pass', ing: 'Checking in…', say: [] }),
    ...each(['check-in kiosk'], { icon: '🎫', label: 'Self check-in', cost: 0, mins: 2, pose: 'Idle', run: 'pass', ing: 'Checking in…', say: [] })],
  'hall/security': each(['metal detector'], { icon: '🛂', label: 'Go through security', cost: 0, mins: 5, pose: 'Idle', run: 'security', ing: 'In security…', say: [] }),
  'hall/gate': [
    ...each(['gate counter'], { icon: '🛫', label: 'Board · Fly home', cost: 600, mins: 720, pose: 'Idle', act: 'flyhome', run: 'board', ing: 'Boarding…', say: [] }),
    ...each(['floor-to-ceiling window'], { icon: '✈️', label: 'Watch the planes', cost: 0, mins: 30, pose: 'Idle', act: 'planes', ing: 'Watching the planes…', say: ['One after another. Who knows which one is carrying someone just arriving in Toronto.'] }),
    ...each(['charging station'], { icon: '🔌', label: 'Charge up', cost: 0, mins: 15, need: { energy: 2, fun: 1 }, pose: 'Idle', ing: 'Charging…', say: ['Crouched by the charging station while the battery crawls from 12% to 31%.'] }),
  ],
  'hall/arrivals': [
    ...each(['baggage carousel'], { icon: '🧳', label: 'Wait for bags', cost: 0, mins: 8, need: { fun: 1, social: 1 }, pose: 'Idle', ing: 'Waiting for bags…', say: ['The carousel goes around three times. The first bag out is never yours.', 'Helped the auntie beside you lift her suitcase off.'] }),
    ...each(['info desk'], { icon: '💁', label: 'Ask directions', cost: 0, mins: 4, need: { social: 1 }, pose: 'Idle', ing: 'Asking directions…', say: ['"For downtown, take the UP Express. Out the door and turn right."'] }),
  ],
  /* 钓台：坐上空钓位开钓、看鱼讯牌，都交给钓鱼的界面（run 'fish'、'fishinfo'）。开钓那一行写的是抛一竿的饵钱和时间（钱在面板里抛竿时才扣）；看鱼讯不花钱、不费时间 */
  pier: [
    ...each(['fishing spot'], { icon: '🎣', label: 'Start fishing', cost: 3, mins: 30, pose: 'Sitting', run: 'fish', ing: 'Fishing…', say: [] }),
    ...each(['fishing report board'], { icon: '📋', label: 'Check the report', cost: 0, mins: 0, pose: 'Idle', run: 'fishinfo', ing: 'Reading the report…', say: [] }),
  ],
};
/** 哪种屋子都认的：坐一会儿、浇点水。候机椅、长椅在今晚新搭的登机口和钓台里 */
export const ANY: Thing[] = [
  ...each(['Sofa'], { ...SIT, icon: '🛋️' }), ...each(['waiting room seat', 'gate seat', 'waiting chair', 'clinic chair', 'bench', 'seating bench', 'platform seat', 'plastic stool'], SIT),
  /* 2026-11-27, the sixty places: the seats of five new rooms (rooms/sixtyRooms.ts: pier/dock, pier/beach, lobby/cntower, arena/ballpark, class/lecture), so each of them has something to do (roomUse.test.ts) */
  ...each(['waiting bench', 'boardwalk bench', 'viewing bench', 'dugout bench', 'lawn bench', 'team bench', 'park bench'], SIT), /* the last two: Christie Pits (arena/pits) */
  ...each(['practice ball rack'], {icon:'🏀', label:'Shoot free throws', cost:0, mins:5, need:{energy:-2,fun:1}, ing:'Shooting free throws…', say:['Your first shot rattles out. The next one drops cleanly.', 'Three dribbles, eyes on the rim. Swish.']}),
  ...each(['Potted plant'], PLANT),
];
/**
 * 装扮放进屋里的摆设（roomProps.ts 里的中文名，规格 1.5 最后一段）：哪种屋子都认，但只有装扮真的摆了这一件才排得上。
 * 每栋楼多出来的那件摆设有一半能用，而且每栋楼不一样。数字和第一批同名的事一模一样（同一个按钮在哪儿都是同一组数字）；吉他架是新的一件“看一看”。
 */
export const DRESS_USE: Thing[] = [
  ...each(['vending machine'], WATER), ...each(['fish tank cabinet'], FISH), ...each(['Money tree', 'areca palm', 'pothos plant stand'], PLANT), ...each(['newspaper rack'], BOOK),
  ...each(['guitar stand'], LOOK('🎸', 'Strum it', 'Strumming…', ['Strummed it twice. The strings are a bit loose and out of tune.'])),
];

/** 这间屋子里认哪些家具：种类/变体的 → 种类的 → 通用的 → 装扮的摆设。同一个家具名只认排在最前面的那一条 */
export function thingsOf(kind: string, v?: string): Thing[] {
  const out: Thing[] = [], seen = new Set<string>(), row = (k: string): Thing[] => (Object.hasOwn(ROOM_USE, k) ? ROOM_USE[k] : []);
  for (const t of [...(v ? row(kind + '/' + v) : []), ...row(kind), ...ANY, ...DRESS_USE]) if (!seen.has(t.n)) { seen.add(t.n); out.push(t); }
  return out;
}

/** 做完说的那一句：轮着来，k 是第几次 */
export const lineOf = (t: Thing, k: number): string => t.say[((Math.floor(k) % t.say.length) + t.say.length) % t.say.length] || '';
/** 选中一件以后左下角那一条上的字：「🏃 跑步机 · 跑十分钟 · $3 · 10 分钟」。不花钱的写「免费」；不费时间的（看鱼讯牌）不写分钟。cost：带 act 的事把 actCost 算出来的钱传进来 */
export const barLine = (t: Thing, cost = t.cost): string => `${t.icon} ${t.n} · ${t.label} · ${cost > 0 ? '$' + cost : 'Free'}${t.mins > 0 ? ` · ${t.mins} min` : ''}`;
/** 正在做的那几秒按钮上的字 */
export const busyLine = (t: Thing): string => t.ing || 'One moment…';
/**
 * 现在做不做得了：做得了返回空字，做不了返回按钮上写的原因。钱不够：「钱不够」；会掉精力的事、精力不够掉的这个数：「太累了，先歇一歇」（两句都和 doAct 的一样）。
 * real：带 act 的事用的是 ACTS 里那件事的数字，把 actCost 算出来的钱和它的 needEnergy 传进来。
 */
export function canDo(t: Thing, s: { money: number; energy: number }, real: { cost?: number; needEnergy?: number } = {}): string {
  const cost = real.cost ?? t.cost, tired = real.needEnergy ?? Math.max(0, -(t.need?.energy || 0));
  if (s.money < cost) return 'Not enough money';
  if (tired > 0 && s.energy < tired) return 'Too tired. Rest first';
  return '';
}
export type Nums = { money: number } & Record<Need, number>;
/** 这件事自己带来的变化（钱和各项需求，需求夹在 0–100）。时间流逝的消耗、技能、带 act / run 的事不在这儿算：那是 store 的 advance、gainSkill、doAct 的事 */
export function afterThing(t: Thing, s: Nums, cost = t.cost): Nums {
  const out: Nums = { ...s, money: s.money - cost };
  for (const [k, v] of Object.entries(t.need || {}) as [Need, number][]) out[k] = Math.max(0, Math.min(100, s[k] + v));
  return out;
}

// ── 点位：人站哪 ──
type Foot = [number, number, number, number];
interface Geo { feet: { it: Item; f: Foot }[]; who: Stand[]; /** 走动的人的路线：[x1, z1, x2, z2] */ routes: Foot[]; /** 地上会动的东西扫过的地方 */ sweeps: Foot[]; /** 门在哪一侧：1 右墙，-1 左墙（装扮把屋子左右对调以后） */ side: 1 | -1 }
/* 图纸是不改的（roomPlan 自己也记着），同一份图纸只量一次：屋里的小标、左下角的列表、同屋的人都要问 */
const GEO = new WeakMap<RoomPlan, Geo>(), SPOTS = new WeakMap<RoomPlan, Spot[]>(), VISIT = new WeakMap<RoomPlan, [number, number][]>();
/* 比大小都让出一丝：刚好卡在线上的点（0.3、0.4 正好凑成 0.5），不同浏览器开方出来的最后一位可能不一样，不让这一位决定“算不算数” */
const E = 1e-9, MAX_SPOTS = 6, MAX_VISIT = 12;
const gap = (x: number, z: number, f: readonly number[]) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
const toSeg = (x: number, z: number, s: readonly number[]) => { const dx = s[2] - s[0], dz = s[3] - s[1], L = dx * dx + dz * dz, u = L ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / L)) : 0; return Math.hypot(x - s[0] - dx * u, z - s[1] - dz * u); };
const mm = (n: number) => Math.round(n * 1000);
const upTo = (n: number, max: number) => Math.max(0, Math.min(Math.floor(n) || 0, max));

function geoOf(plan: RoomPlan): Geo {
  const hit = GEO.get(plan); if (hit) return hit;
  const feet = plan.items.filter((it) => it.layer === 'std').map((it) => ({ it, f: footOf(it) })), who = [...plan.stand, ...plan.extras];
  const routes = who.flatMap((s): Foot[] => (s.walk ? [[s.x, s.z, s.walk[0], s.walk[1]]] : [])), sweeps: Foot[] = [];
  for (const m of plan.movers) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, low = Infinity;
    for (const part of m.parts) { const b = boxOf(part), r = m.spin ? Math.max(Math.hypot(b[0], b[2]), Math.hypot(b[0], b[5]), Math.hypot(b[3], b[2]), Math.hypot(b[3], b[5])) : 0; /* 自己转的东西按转一整圈算 */
      low = Math.min(low, b[1]); x0 = Math.min(x0, m.spin ? -r : b[0]); z0 = Math.min(z0, m.spin ? -r : b[2]); x1 = Math.max(x1, m.spin ? r : b[3]); z1 = Math.max(z1, m.spin ? r : b[5]); }
    if (!(low + Math.min(m.a[1], m.b[1]) < 1.9)) continue; /* 挂在高处的（吊扇、转灯、飞过去的飞机）碰不到人 */
    sweeps.push([x0 + Math.min(m.a[0], m.b[0]), z0 + Math.min(m.a[2], m.b[2]), x1 + Math.max(m.a[0], m.b[0]), z1 + Math.max(m.a[2], m.b[2])]);
  }
  const door = plan.items.find((it) => it.n === 'door' && it.layer === 'wall'), geo: Geo = { feet, who, routes, sweeps, side: door && door.parts[0] && door.parts[0].p[0] < 0 ? -1 : 1 };
  GEO.set(plan, geo); return geo;
}
/** 门口那一块。左右两面墙都当成有门：装扮会把屋子左右对调，门会翻到左墙 */
const atDoor = (plan: RoomPlan, x: number, z: number, deep: number, half: number) => Math.abs(x) > plan.w / 2 - deep && Math.abs(z - plan.door) < half;

/**
 * 用这件家具的时候人站哪：在它占地外沿 0.45–0.9 米的一圈里找，0.1 米一格，先找朝镜头的那一侧，再找两边，最后才是背后。
 * 一定守的：在屋里（离墙 0.25）、离每件占地的家具 0.24、离每个人的位置 0.5、不在门口、离已经排好的点 1.2。尽量守的：不站在走动的人的路线上、不站在会动的东西扫过的地方。找不到返回 null。
 */
function standAt(plan: RoomPlan, g: Geo, f: Foot, taken: readonly Spot[]): [number, number] | null {
  const X = plan.w / 2 - 0.25, Z = plan.d / 2 - 0.25, cx = (f[0] + f[2]) / 2, list: { x: number; z: number; side: number; d: number; off: number }[] = [];
  for (let i = Math.ceil((f[0] - 0.9) * 10 - E); i <= Math.floor((f[2] + 0.9) * 10 + E); i++) for (let k = Math.ceil((f[1] - 0.9) * 10 - E); k <= Math.floor((f[3] + 0.9) * 10 + E); k++) {
    const x = i / 10, z = k / 10, d = gap(x, z, f);
    if (d < 0.45 - E || d > 0.9 + E || Math.abs(x) > X + E || Math.abs(z) > Z + E || atDoor(plan, x, z, 1.0, 0.6)) continue;
    const dx = Math.abs(x - Math.max(f[0], Math.min(f[2], x))), dz = z - Math.max(f[1], Math.min(f[3], z));
    list.push({ x, z, side: Math.abs(dz) >= dx - E ? (dz > 0 ? 0 : 2) : 1, d: mm(d), off: mm(Math.abs(x - cx)) });
  }
  list.sort((a, b) => a.side - b.side || a.d - b.d || a.off - b.off || a.x - b.x || a.z - b.z);
  const must = list.filter((c) => g.feet.every((o) => gap(c.x, c.z, o.f) >= 0.24 - E) && g.who.every((s) => Math.hypot(s.x - c.x, s.z - c.z) >= 0.5 - E) && taken.every((t) => Math.hypot(t.at[0] - c.x, t.at[1] - c.z) >= 1.2 - E));
  const best = must.find((c) => g.routes.every((r) => toSeg(c.x, c.z, r) >= 0.5 - E) && g.sweeps.every((s) => gap(c.x, c.z, s) >= 0.3 - E)) || must[0];
  return best ? [best.x, best.z] : null;
}

function allSpots(plan: RoomPlan): Spot[] {
  const hit = SPOTS.get(plan); if (hit) return hit;
  const g = geoOf(plan), out: Spot[] = [], sat = new Set<Stand>();
  /* 按“做什么”分组：同一件事在一间屋里最多排 max 处，免得一屋子冷柜全是“买瓶水” */
  type Cand = { it: Item; f: Foot; t: Thing; far: boolean; k: number };
  type Group = { max: number; list: Cand[]; next: number };
  const groups: Group[] = [], byLabel = new Map<string, Group>();
  for (const t of thingsOf(plan.kind, plan.v)) {
    const gr: Group = byLabel.get(t.label) || { max: t.max ?? 2, list: [], next: 0 }; if (!byLabel.has(t.label)) { byLabel.set(t.label, gr); groups.push(gr); }
    /* 先取离有名有姓的人不少于 1 米的（点小标不会点到街坊身上），再按靠前、靠中间排 */
    g.feet.forEach((e, k) => { if (e.it.n === t.n) gr.list.push({ ...e, t, k, far: plan.stand.every((s) => gap(s.x, s.z, e.f) >= 1 - E) }); });
  }
  const cz = (c: Cand) => mm((c.f[1] + c.f[3]) / 2), cx = (c: Cand) => mm((c.f[0] + c.f[2]) / 2);
  for (const gr of groups) gr.list.sort((a, b) => Number(b.far) - Number(a.far) || cz(b) - cz(a) || Math.abs(cx(a)) - Math.abs(cx(b)) || cx(a) - cx(b) || a.k - b.k);
  /* 一轮一轮来：每件事先各排一处，有空再排第二处。这样点少的时候（省电模式只要前 4 个）也是每样一个，而且少要几个拿到的就是多要几个的前几个 */
  for (let round = 0; out.length < MAX_SPOTS; round++) {
    let tried = false;
    for (const gr of groups) {
      if (out.length >= MAX_SPOTS) break; if (gr.max <= round) continue;
      while (gr.next < gr.list.length) {
        tried = true; const c = gr.list[gr.next++], at = standAt(plan, g, c.f, out); if (!at) continue;
        const nx = Math.max(c.f[0], Math.min(c.f[2], at[0])), nz = Math.max(c.f[1], Math.min(c.f[3], at[1]));
        const spot: Spot = { i: out.length, thing: c.t, at, ry: Math.atan2(nx - at[0], nz - at[1]), top: Math.round(Math.max(...c.it.parts.map((p) => boxOf(p)[4])) * 100) / 100, c: [(c.f[0] + c.f[2]) / 2, (c.f[1] + c.f[3]) / 2] };
        /* 能真的坐上去 / 站上去的位置：只给“坐”“跑”这种要上家具的事，位置本来就是这个姿势、不是给店员留的、不在二楼，离这件家具不到 0.3 米；一个位置只给一个点 */
        if (c.t.pose === 'Sitting' || c.t.pose === 'Run') {
          let seat: Stand | undefined, near = 0.3 - E;
          for (const s of g.who) { if (!s.on || s.staff || s.a !== c.t.pose || (s.y || 0) > 2 || sat.has(s)) continue; const d = gap(s.x, s.z, c.f); if (d < near) { near = d; seat = s; } }
          if (seat) { spot.seat = seat; sat.add(seat); }
        }
        out.push(spot); break;
      }
    }
    if (!tried) break;
  }
  SPOTS.set(plan, out); return out;
}
/**
 * 这间屋里能用的点，最多 cap 个（平常 6，省电模式 4；再多也只有 6 个）。i 就是下标；少要几个，拿到的就是多要几个的前几个，所以两台设备说的“第 2 个点”是同一个。
 * 结果只由图纸决定。返回的东西是记着的那一份，不要改它。
 */
export function spotsOf(plan: RoomPlan, cap = 6): Spot[] { const all = allSpots(plan); return all.slice(0, upTo(cap, all.length)); }

function allVisitors(plan: RoomPlan): [number, number][] {
  const hit = VISIT.get(plan); if (hit) return hit;
  const g = geoOf(plan), ats = allSpots(plan).map((s) => s.at), X = plan.w / 2 - 0.45, Z = plan.d / 2 - 0.45;
  /* 从门那一侧的前排开始：离“门这一侧、靠前”的那个点越近越先挑，前后的远近比左右多算一半，所以先排满前排再往里。用整数算（十分之一米），哪种浏览器排出来都一样 */
  const ax = g.side * Math.round((plan.w / 2 - 1.6) * 10), az = Math.round((plan.d / 2 - 0.8) * 10), list: { x: number; z: number; cost: number; i: number; k: number }[] = [];
  for (let i = Math.ceil(-X * 5 - E); i <= Math.floor(X * 5 + E); i++) for (let k = Math.ceil(-Z * 5 - E); k <= Math.floor(Z * 5 + E); k++) {
    const x = i / 5, z = k / 5; if (atDoor(plan, x, z, 1.2, 0.8)) continue;
    if (!g.feet.every((o) => gap(x, z, o.f) >= 0.3 - E) || !g.who.every((s) => Math.hypot(s.x - x, s.z - z) >= 0.7 - E) || !g.routes.every((r) => toSeg(x, z, r) >= 0.7 - E)) continue;
    if (!ats.every((a) => Math.hypot(a[0] - x, a[1] - z) >= 0.7 - E) || !g.sweeps.every((s) => gap(x, z, s) >= 0.3 - E)) continue;
    list.push({ x, z, cost: 4 * (2 * i - ax) ** 2 + 9 * (2 * k - az) ** 2, i, k });
  }
  list.sort((a, b) => a.cost - b.cost || b.k - a.k || g.side * (b.i - a.i));
  const out: [number, number][] = [];
  for (const c of list) { if (out.length >= MAX_VISIT) break; if (out.every((o) => Math.hypot(o[0] - c.x, o[1] - c.z) >= 0.9 - E)) out.push([c.x, c.z]); }
  VISIT.set(plan, out); return out;
}
/**
 * 给玩家站的空地，最多 n 个（平常 6）：0.2 米一格；离家具 0.3、离每个人的位置和他们走的路线 0.7、离每个能用的点 0.7、避开两侧的门口和地上会动的东西；互相隔 0.9。
 * 第 0 个在门这一侧的前排，后面的挨着往里排；少要几个，拿到的就是多要几个的前几个。结果只由图纸决定。返回的东西是记着的那一份，不要改它。
 */
export function visitorSpots(plan: RoomPlan, n = 6): [number, number][] { const all = allVisitors(plan); return all.slice(0, upTo(n, all.length)); }

/** Find a clear aisle near the middle of the dressed room, including room for a person at both ends. */
export function aisleWalk(plan: RoomPlan, seed: number): Stand | undefined {
  const g = geoOf(plan), visitors = visitorSpots(plan), spots = allSpots(plan);
  const free = (x: number, z: number) =>
    Math.abs(x) <= plan.w / 2 - 0.5 && Math.abs(z) <= plan.d / 2 - 0.5 &&
    !atDoor(plan, x, z, 0.9, 0.6) &&
    g.feet.every(({ f }) => gap(x, z, f) >= 0.32) &&
    g.sweeps.every((f) => gap(x, z, f) >= 0.36) &&
    g.who.every((s) => Math.hypot(x - s.x, z - s.z) >= 0.64) &&
    g.routes.every((r) => toSeg(x, z, r) >= 0.64) &&
    visitors.every(([vx, vz]) => Math.hypot(x - vx, z - vz) >= 0.64) &&
    spots.every(({ at }) => Math.hypot(x - at[0], z - at[1]) >= 0.52);
  const centers: [number, number][] = [];
  for (let x = Math.ceil(1 - plan.w) / 2; x <= plan.w / 2 - 0.5; x += 0.5) {
    for (let z = Math.ceil(1 - plan.d) / 2; z <= plan.d / 2 - 0.5; z += 0.5) {
      if (free(x, z)) centers.push([x, z]);
    }
  }
  const focusX = ((seed % 5) - 2) * 0.35;
  const score = ([x, z]: [number, number]) => (x - focusX) ** 2 + (z + plan.d * 0.12) ** 2;
  centers.sort((a, b) => score(a) - score(b));
  const directions = [0, 1, 2, 3].map((k) => {
    const angle = ((seed + k) % 4) * Math.PI / 4;
    return [Math.cos(angle), Math.sin(angle)];
  });
  for (const half of [1.8, 1.2, 0.75]) {
    for (const [x, z] of centers) for (const [dx, dz] of directions) {
      const steps = Math.ceil(half / 0.1);
      let clear = true;
      for (let i = -steps; i <= steps; i++) {
        const dist = half * i / steps;
        if (!free(x + dx * dist, z + dz * dist)) { clear = false; break; }
      }
      if (clear) return { x: x - dx * half, z: z - dz * half, ry: Math.atan2(dx, dz), walk: [x + dx * half, z + dz * half] };
    }
  }
}

// 游戏数据：职业、食物、家具、住处、每日任务、寻宝、随机事件。
// 本地内容参考 docs/shenzhen-research.md；价格和工资是游戏数值，不是现实价格。
import { CHAINS, carName, chainNote, chainSign } from './brands';
import { SPOT_ACTS, SPOT_LIST, spotPlace, type Spot, type SpotId } from './spots';
import { MOTORCYCLES, MOTORCYCLE_IDS } from './motorcycles';
import { NEW_FURN } from './furnCatalog';

export type Skill = 'fit' | 'talk' | 'code' | 'cook' | 'biz';
export const SKILLS: Record<Skill, { name: string; icon: string }> = {
  fit: { name: 'Fitness', icon: '💪' }, talk: { name: 'Charisma', icon: '🗣️' }, code: { name: 'Tech', icon: '💻' }, cook: { name: 'Cooking', icon: '🍳' }, biz: { name: 'Business', icon: '📈' },
};
export type Need = 'hunger' | 'energy' | 'fun' | 'social' | 'hygiene' | 'bladder';
export const NEEDS: Record<Need, { name: string; icon: string; color: string; perHour: number }> = {
  hunger: { name: 'Hunger', icon: '🍚', color: '#66bb6a', perHour: 5.5 },
  energy: { name: 'Energy', icon: '⚡', color: '#ffb300', perHour: 4 },
  fun: { name: 'Fun', icon: '🎮', color: '#ab47bc', perHour: 4.5 },
  social: { name: 'Social', icon: '💬', color: '#29b6f6', perHour: 3 },
  hygiene: { name: 'Hygiene', icon: '🫧', color: '#26c6da', perHour: 3.5 },
  bladder: { name: 'Bladder', icon: '🚽', color: '#8d6e63', perHour: 7 },
};

/** `wage` is the hourly rate in dollars per game hour (never under pay.ts MIN_WAGE); shifts are 4, 8 or 12 hours and all pay arithmetic lives in pay.ts. `tier` is a stored id; pay.ts TIER_LABEL has the player-facing names. */
export interface JobDef { name: string; wage: number; needXp: number; skill?: [Skill, number]; gain: Skill; where: string; tier: string; desc: string;
  /** Minimum education (0 none / high school, 1 college diploma, 2 university degree) */ edu?: number; /** 要自己有电动车 */ ebike?: boolean; /** 要自己有小汽车 */ car?: boolean }
export const JOBS: Record<string, JobDef> = {
  daily: { name: 'Day Labourer', wage: 25, needXp: 0, gain: 'fit', where: 'Parkdale', tier: 'Bottom', desc: 'Cash day labour through a temp agency: show up at six, get sent wherever they need hands. Paid at the end of the shift, with no promise of work tomorrow.' },
  flyer: { name: 'Flyer Distributor', wage: 25, needXp: 0, gain: 'talk', where: 'Parkdale', tier: 'Bottom', desc: 'An afternoon at the GO station entrance in a parka: "Hi there, free trial at the gym?" Most people keep walking.' },
  waiter: { name: 'Restaurant Server', wage: 25, needXp: 2, gain: 'cook', where: 'St. Lawrence', tier: 'Bottom', desc: 'Take orders, assemble trays and keep the counter moving through the lunch rush.' },
  guard: { name: 'Condo Security Guard', wage: 25, needXp: 4, gain: 'fit', where: 'Parkdale', tier: 'Bottom', desc: 'Get your security licence and it\'s a desk, a logbook and a wall of cameras. The night shifts are rough, though.' },
  tea: { name: 'Bubble Tea Clerk', wage: 25, needXp: 0, gain: 'talk', where: 'Chinatown', tier: 'Entry', desc: 'Tapioca, taro, hand-pounded lemon tea: hundreds of cups shaken a day.' },
  line: { name: 'Assembly Line Worker', wage: 26, needXp: 6, gain: 'fit', where: 'North York', tier: 'Bottom', desc: 'Placed by a temp agency. Overtime can make a long shift worthwhile.' },
  sort: { name: 'Parcel Sorter (Night Shift)', wage: 28, needXp: 8, skill: ['fit', 1], gain: 'fit', where: 'Parkdale', tier: 'Bottom', desc: 'Sort parcels all night, catch up on sleep by day.' },
  cs: { name: 'Call Centre Agent', wage: 32, needXp: 18, skill: ['talk', 1], gain: 'talk', where: 'Pacific Mall', tier: 'Entry', desc: '"Thank you for calling, how can I help you today?" This call may be recorded.' },
  pc: { name: 'Pacific Mall PC Assembler', wage: 34, needXp: 20, gain: 'code', where: 'Pacific Mall', tier: 'Entry', desc: 'The booth boss teaches you to build PCs, apply screen protectors and fix phones.' },
  rider: { name: 'Food Delivery Courier', wage: 38, needXp: 14, skill: ['fit', 2], gain: 'fit', where: 'City-wide', tier: 'Entry', desc: 'The more you ride, the more you make, and orders pay extra in a snowstorm. Good gloves are not optional.' },
  sales: { name: 'Sales Rep', wage: 44, needXp: 30, skill: ['talk', 3], gain: 'biz', where: 'Downtown', tier: 'Mid-level', desc: 'Base pay plus commission. You talk for a living, and you learn to say "sorry" like a Canadian.' },
  ecom: { name: 'E-Commerce Operations', wage: 58, needXp: 45, skill: ['biz', 3], gain: 'biz', where: 'Markham', tier: 'Mid-level', desc: 'Online storefronts, ad budgets, return rates. On Black Friday you\'re up all night watching the orders roll in.' },
  dev: { name: 'Liberty Village Developer', wage: 95, needXp: 60, skill: ['code', 5], gain: 'code', where: 'Etobicoke', tier: 'Senior', desc: 'Stand-up at ten, free cold brew, a dog under the next desk. The night before a launch the lights stay on late.' },
  pm: { name: 'Product Manager', wage: 115, needXp: 90, skill: ['talk', 4], gain: 'biz', where: 'Etobicoke', tier: 'Senior', desc: '"This feature is really simple."' },
  boss: { name: 'Pacific Mall Booth Owner', wage: 160, needXp: 120, skill: ['biz', 6], gain: 'biz', where: 'Pacific Mall', tier: 'Top', desc: 'One small counter: shop in front, workshop in back. You\'re the boss now.' },
  barista: { name: 'Barista', wage: 27, needXp: 4, gain: 'cook', where: 'Liberty Village', tier: 'Entry', desc: 'Botch the latte art and you drink it yourself.' },
  ground: { name: 'Airport Ground Crew', wage: 34, needXp: 12, gain: 'fit', where: 'Mississauga', tier: 'Entry', desc: 'Guiding boarding, hauling bags, finding lost passengers. The early shift means up at four.' },
  cabin: { name: 'Flight Attendant', wage: 76, needXp: 50, skill: ['talk', 4], gain: 'talk', where: 'Mississauga', tier: 'Mid-level', edu: 1, desc: '"Ladies and gentlemen, we\'ll be taking off shortly." Four legs a day.' },
  // 第二批职业：学历、车、电动车开始成为门槛
  security: { name: 'Event Security Guard', wage: 25, needXp: 3, gain: 'talk', where: 'City-wide', tier: 'Bottom', desc: '"Bags open, please. Enjoy the game." Two thousand times a night at the arena doors.' },
  courier: { name: 'Parcel Courier', wage: 31, needXp: 10, gain: 'fit', where: 'City-wide', tier: 'Entry', ebike: true, desc: 'Two hundred parcels a van, and porch steps until your legs give out. Forget about time off between Black Friday and Christmas.' },
  agent: { name: 'Real Estate Office', wage: 36, needXp: 16, skill: ['talk', 2], gain: 'talk', where: 'Etobicoke', tier: 'Entry', desc: 'Ten showings for one deal. "Offers are being held until Tuesday, and there are already three registered."' },
  driver: { name: 'Rideshare Driver', wage: 46, needXp: 20, gain: 'talk', where: 'City-wide', tier: 'Mid-level', car: true, desc: 'Your own car, your own hours, with rush-hour bonuses. You hear every kind of story from the back seat.' },
  nurse: { name: 'Walk-in Clinic Nurse', wage: 52, needXp: 30, gain: 'fit', where: 'Sunnybrook Hospital', tier: 'Mid-level', edu: 1, desc: 'Needles, dressings, blood pressure. All the regulars in the waiting room know you by name.' },
  teacher: { name: 'Tutor', wage: 56, needXp: 35, skill: ['talk', 3], gain: 'talk', where: 'Downtown', tier: 'Mid-level', edu: 2, desc: 'Evenings and weekends are your working hours. The parents\' emails are harder to manage than the class.' },
  streamer: { name: 'Livestream Seller', wage: 62, needXp: 40, skill: ['talk', 4], gain: 'biz', where: 'Markham', tier: 'Mid-level', desc: '"Okay everyone, three, two, one, link\'s up!" Six hours a stream.' },
  pilot: { name: 'Drone Test Pilot', wage: 70, needXp: 45, skill: ['code', 3], gain: 'code', where: 'Etobicoke', tier: 'Mid-level', edu: 1, desc: 'The job, every day, is to fly the drone to its limit and write down what went wrong.' },
  designer: { name: 'UI Designer', wage: 78, needXp: 50, skill: ['code', 3], gain: 'code', where: 'Etobicoke', tier: 'Senior', edu: 1, desc: '"Make the logo bigger. A little bigger."' },
  hardware: { name: 'Hardware Engineer', wage: 90, needXp: 58, skill: ['code', 4], gain: 'code', where: 'Pacific Mall', tier: 'Senior', edu: 1, desc: 'Design the board in the morning, source parts at Pacific Mall in the afternoon, build the prototype by evening. No time wasted.' },
  analyst: { name: 'Bay Street Analyst', wage: 135, needXp: 100, skill: ['biz', 5], gain: 'biz', where: 'Downtown', tier: 'Top', edu: 2, desc: 'Research notes, earnings calls, watching the TSX. In a bull market everyone calls you a guru; in a bear market nobody picks up the phone.' },
  // 第三批：只有多伦多才有的几份工
  lifeguard: { name: 'Woodbine Beach Lifeguard', wage: 29, needXp: 8, skill: ['fit', 2], gain: 'fit', where: 'Scarborough', tier: 'Entry', desc: 'On long weekends the water is shoulder to shoulder, and you blow the whistle till you\'re out of breath. Lake Ontario is cold even in July.' },
  guide: { name: 'Casa Loma Tour Guide', wage: 30, needXp: 10, skill: ['talk', 1], gain: 'talk', where: 'Casa Loma', tier: 'Entry', desc: '"Right this way, everyone: up ahead is the Great Hall, with a ceiling eighteen metres high." Up and down the towers eight times a day.' },
  painter: { name: 'Guild Park Studio Artist', wage: 31, needXp: 12, gain: 'biz', where: 'Guild', tier: 'Entry', desc: 'Lake and Bluffs landscapes for the visitors, pet portraits on commission. Paint enough pine trees and you can do one with your eyes closed.' },
  port: { name: 'Port Lands Tally Clerk', wage: 34, needXp: 14, skill: ['fit', 1], gain: 'fit', where: 'Scarborough', tier: 'Entry', desc: 'Check the cargo off the lake freighters one load at a time. Ships don\'t wait: if it docks at midnight, you start at midnight.' },
  jewel: { name: 'Little India Jewellery Clerk', wage: 42, needXp: 24, skill: ['talk', 2], gain: 'biz', where: 'Little India', tier: 'Mid-level', desc: 'Half the city buys its wedding gold on Gerrard. Weigh by the gram, keep your hands steady and your words sweet.' },
  dimsum: { name: 'Dim Sum Chef', wage: 48, needXp: 28, skill: ['cook', 3], gain: 'cook', where: 'Downtown', tier: 'Mid-level', desc: 'Start at 4 a.m. wrapping har gow: four to a basket, no fewer than twelve pleats each. The Sunday lineup is out the door by ten.' },
  // 第四批（2026-11-27）：工地、电厂、水厂、外贸、大厂。地图上有对应的地方（亨伯湾工地、湖景电厂、自来水厂），门口的招工栏和手机「直聘」都能应聘
  site: { name: 'Construction Labourer', wage: 30, needXp: 5, gain: 'fit', where: 'Humber Bay', tier: 'Bottom', desc: 'Hauling bricks, tying rebar, pushing wheelbarrows, paid by the day. Keep your hard hat\'s chin strap done up.' },
  water: { name: 'Water Plant Inspector', wage: 40, needXp: 18, gain: 'fit', where: 'Mississauga', tier: 'Entry', desc: 'Walk the settling basins and filter beds, read the meters, take water samples. Water passes several checks before it leaves the plant.' },
  intern: { name: 'Big Tech Intern', wage: 40, needXp: 20, skill: ['code', 2], gain: 'code', where: 'Etobicoke', tier: 'Entry', edu: 1, desc: 'Your badge is a different colour from the full-timers\'. Return offers are few, so your code has to be something your mentor can\'t pick apart.' },
  elec: { name: 'Hydro Repair Worker', wage: 46, needXp: 22, skill: ['fit', 2], gain: 'fit', where: 'City-wide', tier: 'Mid-level', desc: 'Wherever the power is out, that\'s where you go. It\'s busiest after a blizzard, checking line by line.' },
  trade: { name: 'Export Sales Rep', wage: 50, needXp: 32, skill: ['talk', 3], gain: 'biz', where: 'East York', tier: 'Mid-level', desc: 'Chasing customers by day, waiting on overseas emails by night. Quotes, samples, customs paperwork: one order can take three months.' },
  plant: { name: 'Power Plant Operator', wage: 54, needXp: 28, skill: ['code', 2], gain: 'code', where: 'Etobicoke', tier: 'Mid-level', edu: 1, desc: 'Rotating shifts, watching a screen full of temperatures, pressures and loads. If the whole city\'s lights are on, your shift went fine.' },
  crane: { name: 'Tower Crane Operator', wage: 66, needXp: 40, skill: ['fit', 3], gain: 'fit', where: 'Humber Bay', tier: 'Mid-level', desc: 'All day in a cab dozens of metres up, and nobody stands under the hook. You need a ticket to run it.' },
  trademgr: { name: 'Export Sales Manager', wage: 98, needXp: 80, skill: ['biz', 5], gain: 'biz', where: 'East York', tier: 'Senior', edu: 1, desc: 'You take a small team around the trade shows and have a few steady clients. When the exchange rate moves, the profit moves with it.' },
  /* 2026-11-28：去的地方也是上班的地方——健身房、网吧、银行、酒店、商场、车厂、物流园、菜市场、洗浴中心各有一份工 */
  coach: { name: 'Fitness Trainer', wage: 48, needXp: 26, skill: ['fit', 3], gain: 'fit', where: 'GoodLife Fitness', tier: 'Mid-level', desc: 'Lead group classes, watch people\'s form, talk them into memberships. You still train two hours a day yourself.' },
  netadmin: { name: 'Gaming Lounge Attendant', wage: 25, needXp: 3, gain: 'code', where: 'Gaming Lounge', tier: 'Bottom', desc: 'Boot up, reboot, bring over energy drinks. The overnight shift is the longest; by dawn half the room is asleep in their chairs.' },
  teller: { name: 'Bank Teller', wage: 60, needXp: 36, skill: ['talk', 3], gain: 'biz', where: 'Bank', tier: 'Mid-level', edu: 1, desc: 'Count cash, open accounts, warn people about scams. "Please check that it\'s correct" a few hundred times a day.' },
  receptionist: { name: 'Hotel Front Desk', wage: 33, needXp: 12, skill: ['talk', 1], gain: 'talk', where: 'Hotel', tier: 'Entry', desc: 'Check-ins, check-outs, calling cabs for guests. On the night shift you hold out until dawn.' },
  shopguide: { name: 'Mall Sales Associate', wage: 28, needXp: 6, gain: 'talk', where: 'Eaton Centre', tier: 'Entry', desc: 'On your feet all day, folding clothes all day. "Feel free to try it on" two hundred times.' },
  carline: { name: 'Auto Assembly Worker', wage: 36, needXp: 12, skill: ['fit', 1], gain: 'fit', where: 'Oshawa', tier: 'Entry', desc: 'A car rolls off the line every minute or two. Tighten bolts, fit the trim; the line waits for nobody.' },
  forklift: { name: 'Forklift Operator', wage: 42, needXp: 20, skill: ['fit', 2], gain: 'fit', where: 'Vaughan', tier: 'Mid-level', desc: 'Pallets in, pallets out, and honk at every corner. All-nighters are normal in the weeks before Christmas.' },
  stallhand: { name: 'Market Stall Helper', wage: 25, needXp: 0, gain: 'cook', where: 'Food market', tier: 'Bottom', desc: 'Unload the truck before dawn, set out the produce, weigh, gut fish. It takes three washes before the fish smell fades from your hands.' },
  /* 2026-11-29：自由村里更多的公司在招人；商场的影院和超市、北约克的汽修厂也招 */
  qa: { name: 'QA Engineer', wage: 70, needXp: 40, skill: ['code', 3], gain: 'code', where: 'Etobicoke', tier: 'Mid-level', edu: 1, desc: 'Everyone else finishes and goes to eat; that\'s when your work starts. The night before launch, the whole team waits for your nod.' },
  ops: { name: 'Ops Engineer', wage: 78, needXp: 48, skill: ['code', 3], gain: 'code', where: 'Etobicoke', tier: 'Mid-level', edu: 1, desc: 'The server room is freezing. When your phone goes off at midnight, you know another machine has dropped offline.' },
  chip: { name: 'Chip Verification Engineer', wage: 120, needXp: 95, skill: ['code', 6], gain: 'code', where: 'Etobicoke', tier: 'Senior', edu: 2, desc: 'Before a chip is ever made, it has to be "run" on a computer hundreds of millions of times.' },
  algo: { name: 'Machine Learning Engineer', wage: 130, needXp: 100, skill: ['code', 6], gain: 'code', where: 'Etobicoke', tier: 'Top', edu: 2, desc: 'A week of tuning parameters and the score went up 0.3 points. The team says that\'s a lot.' },
  usher: { name: 'Ballpark Usher', wage: 30, needXp: 6, gain: 'talk', where: 'Rogers Centre', tier: 'Entry', desc: 'Check tickets, show people to their seats, sweep up peanut shells after the game. You\'ve seen the ninth inning of countless ball games.' },
  stocker: { name: 'Grocery Stock Clerk', wage: 30, needXp: 6, gain: 'fit', where: 'Eaton Centre', tier: 'Entry', desc: 'Fill the shelves and pull whatever is close to its date. Twenty thousand steps on a sale day.' },
  mechanic: { name: 'Apprentice Mechanic', wage: 36, needXp: 12, skill: ['fit', 1], gain: 'fit', where: 'North York', tier: 'Entry', desc: 'First you learn tire patches and oil changes; the grease never quite washes off. The boss says three years to get your ticket.' },
  scrubber: { name: 'Spa Scrub Attendant', wage: 34, needXp: 8, skill: ['fit', 1], gain: 'fit', where: 'Spa & Sauna', tier: 'Entry', desc: 'Towels, scrub mitts, sauna rooms. Forty backs a day; the strength in your hands is earned.' },
  senior: { name: 'Big Tech Senior Engineer', wage: 140, needXp: 110, skill: ['code', 7], gain: 'code', where: 'Etobicoke', tier: 'Top', edu: 2, desc: 'Lead projects, review other people\'s code, get up at night for production incidents. The year-end stock grant keeps you up more than the salary does.' },
};

export interface FoodDef { name: string; price: number; hunger: number; energy: number; fun: number; at: 'eat' | 'store' | 'snack' | 'tea' | 'cheap' | 'bbq' | 'hk' | 'hksnack' | 'air' | 'seafood' | 'cafe' | 'yumcha'
    | 'mixue' | 'shaxian' | 'lamian' | 'huangmen' | 'sanjin' | 'wallace' | 'zhengxin' | 'malatang' | 'mcd' | 'luckin' | 'heytea' | 'muwu' | 'mdw' | 'fruit';
  /** 坐下来吃的一顿正餐（要 25 分钟、算“吃了一顿饭”）。不写的话，只有小餐馆和小吃街的东西算正餐 */ meal?: boolean }
/** 这样东西算不算一顿正餐 */
export const isMeal = (f: FoodDef): boolean => f.meal ?? (f.at === 'eat' || f.at === 'snack');
export const FOODS: Record<string, FoodDef> = {
  // ── 连锁小店的东西（店在 brands.ts；价钱是游戏里的数字） ──
  mx_cone: { name: 'Vanilla cone', price: 2, hunger: 3, energy: 0, fun: 5, at: 'mixue' },
  mx_lemon: { name: 'Lemonade slush', price: 4, hunger: 2, energy: 3, fun: 6, at: 'mixue' },
  mx_milktea: { name: 'Mini Blizzard', price: 6, hunger: 6, energy: 2, fun: 8, at: 'mixue' },
  mx_orange: { name: 'Orange slush float', price: 6, hunger: 3, energy: 3, fun: 7, at: 'mixue' },
  sx_banmian: { name: 'Dan dan noodles', price: 7, hunger: 30, energy: 2, fun: 2, at: 'shaxian', meal: true },
  sx_zhengjiao: { name: 'Steamed dumplings (one basket)', price: 8, hunger: 28, energy: 2, fun: 2, at: 'shaxian', meal: true },
  sx_bianrou: { name: 'Wonton soup', price: 8, hunger: 24, energy: 2, fun: 3, at: 'shaxian', meal: true },
  sx_yatui: { name: 'BBQ duck on rice', price: 15, hunger: 48, energy: 3, fun: 3, at: 'shaxian', meal: true },
  sx_dunguan: { name: 'Hot and sour soup', price: 10, hunger: 14, energy: 7, fun: 3, at: 'shaxian' },
  lm_niurou: { name: 'Beef noodle soup', price: 13, hunger: 42, energy: 3, fun: 2, at: 'lamian', meal: true },
  lm_daoxiao: { name: 'Tomato egg knife-cut noodles', price: 14, hunger: 40, energy: 3, fun: 3, at: 'lamian', meal: true },
  lm_dapanji: { name: 'Spicy chicken noodles (large)', price: 22, hunger: 58, energy: 4, fun: 5, at: 'lamian', meal: true },
  hm_ji: { name: 'Braised chicken on rice', price: 18, hunger: 50, energy: 3, fun: 4, at: 'huangmen', meal: true },
  hm_da: { name: 'Braised chicken (large, with rice)', price: 23, hunger: 62, energy: 4, fun: 4, at: 'huangmen', meal: true },
  hm_paigu: { name: 'Braised pork rib rice', price: 25, hunger: 56, energy: 4, fun: 6, at: 'huangmen', meal: true },
  sj_bao: { name: 'Soup dumplings (one basket)', price: 6, hunger: 22, energy: 2, fun: 3, at: 'sanjin', meal: true },
  sj_regan: { name: 'Sesame noodles', price: 7, hunger: 28, energy: 2, fun: 2, at: 'sanjin', meal: true },
  sj_doujiang: { name: 'Soy milk', price: 2, hunger: 6, energy: 1, fun: 1, at: 'sanjin' },
  sj_egg: { name: 'Green onion pancake', price: 2, hunger: 8, energy: 1, fun: 0, at: 'sanjin' },
  wl_burger: { name: 'Spicy chicken sandwich', price: 10, hunger: 30, energy: 2, fun: 4, at: 'wallace', meal: true },
  wl_set: { name: 'Chicken combo (sandwich + fries + pop)', price: 20, hunger: 48, energy: 3, fun: 7, at: 'wallace', meal: true },
  wl_chicken: { name: 'Chicken tenders (three) with a biscuit', price: 12, hunger: 26, energy: 2, fun: 5, at: 'wallace' },
  zx_jipai: { name: 'Giant chicken cutlet', price: 13, hunger: 26, energy: 1, fun: 6, at: 'zhengxin' },
  zx_chang: { name: 'Sausage on a stick', price: 4, hunger: 8, energy: 0, fun: 3, at: 'zhengxin' },
  zx_suanmei: { name: 'Fresh lemonade', price: 4, hunger: 2, energy: 2, fun: 4, at: 'zhengxin' },
  ml_tang: { name: 'Malatang (pick your own, about a pound)', price: 26, hunger: 50, energy: 3, fun: 8, at: 'malatang', meal: true },
  ml_ban: { name: 'Dry-tossed malatang', price: 22, hunger: 44, energy: 3, fun: 8, at: 'malatang', meal: true },
  mc_set: { name: 'Burger + pop mini combo', price: 14, hunger: 30, energy: 2, fun: 5, at: 'mcd', meal: true },
  mc_big: { name: 'Big burger combo with fries', price: 29, hunger: 52, energy: 4, fun: 8, at: 'mcd', meal: true },
  mc_cone: { name: 'Soft-serve cone', price: 5, hunger: 3, energy: 0, fun: 5, at: 'mcd' },
  lk_coco: { name: 'Iced capp', price: 10, hunger: 4, energy: 14, fun: 6, at: 'luckin' },
  lk_americano: { name: 'Double-double (large)', price: 10, hunger: 0, energy: 17, fun: 2, at: 'luckin' },
  lk_orange: { name: 'French vanilla + 10 Timbits', price: 13, hunger: 2, energy: 15, fun: 6, at: 'luckin' },
  ht_grape: { name: 'Fresh grape tea', price: 19, hunger: 6, energy: 3, fun: 16, at: 'heytea' },
  ht_boba: { name: 'Brown sugar boba milk', price: 15, hunger: 8, energy: 2, fun: 13, at: 'heytea' },
  ht_tea: { name: 'Jasmine green tea (no ice, less sugar)', price: 8, hunger: 1, energy: 4, fun: 6, at: 'heytea' },
  mw_chuan: { name: 'BBQ platter (brisket · ribs · wings)', price: 48, hunger: 46, energy: 2, fun: 18, at: 'muwu', meal: true },
  mw_qiezi: { name: 'Grilled corn with garlic butter', price: 14, hunger: 14, energy: 1, fun: 6, at: 'muwu' },
  mw_beer: { name: 'Draft beer', price: 10, hunger: 2, energy: -3, fun: 9, at: 'muwu' },
  md_bao: { name: 'Bagel with cream cheese', price: 6, hunger: 20, energy: 2, fun: 2, at: 'mdw', meal: true },
  md_jiaozi: { name: 'Lox bagel with capers', price: 16, hunger: 40, energy: 3, fun: 4, at: 'mdw', meal: true },
  md_mian: { name: 'Breakfast sandwich (egg · peameal · cheddar)', price: 15, hunger: 40, energy: 3, fun: 3, at: 'mdw', meal: true },
  md_doujiang: { name: 'Drip coffee', price: 4, hunger: 6, energy: 2, fun: 2, at: 'mdw' },
  fr_cut: { name: 'Cut fruit tray', price: 12, hunger: 12, energy: 4, fun: 8, at: 'fruit' },
  fr_melon: { name: 'Half a watermelon', price: 15, hunger: 16, energy: 3, fun: 10, at: 'fruit' },
  fr_lychee: { name: 'Family-size bag of ketchup chips', price: 18, hunger: 10, energy: 2, fun: 12, at: 'fruit' },
  rice: { name: 'Burger and fries', price: 18, hunger: 50, energy: 4, fun: 4, at: 'eat' },
  changfen: { name: 'Bagel with cream cheese + coffee', price: 9, hunger: 26, energy: 2, fun: 3, at: 'eat' },
  chaofen: { name: 'Jamaican beef patty in coco bread', price: 10, hunger: 34, energy: 2, fun: 3, at: 'eat' },
  mutong: { name: 'Chicken shawarma wrap', price: 16, hunger: 46, energy: 3, fun: 2, at: 'eat' },
  noodle: { name: 'Pho (beef noodle soup)', price: 15, hunger: 42, energy: 3, fun: 2, at: 'eat' },
  guotiao: { name: 'Butter chicken with naan', price: 22, hunger: 48, energy: 5, fun: 6, at: 'eat' },
  yeziji: { name: 'Sushi boat (to share)', price: 68, hunger: 70, energy: 8, fun: 18, at: 'eat' },
  cup: { name: 'Cup noodles', price: 6, hunger: 22, energy: 0, fun: -2, at: 'store' },
  med: { name: 'Cold medicine', price: 15, hunger: 0, energy: 2, fun: 0, at: 'store' },
  bull: { name: 'Red Bull', price: 7, hunger: 2, energy: 18, fun: 1, at: 'store' },
  tea: { name: 'Ketchup chips and a pop', price: 12, hunger: 4, energy: 3, fun: 10, at: 'store' },
  liangcha: { name: 'Ginger ale', price: 6, hunger: 1, energy: 4, fun: -1, at: 'store' },
  water: { name: 'Bottled water', price: 2, hunger: 3, energy: 1, fun: 0, at: 'store' },
};

/** 家具：w/d 是缩放后的占地（用于摆放和选中框），scale 是 GLB 模型缩放 */
export interface FurnDef { name: string; price: number; w: number; d: number; scale: number; /** 没有现成模型，用几个方块圆柱拼出来 */ prim?: boolean }
export const FURN: Record<string, FurnDef> = {
  bed: { name: 'Bed', price: 380, w: 1.6, d: 3.0, scale: 0.75 },
  desk: { name: 'Desk', price: 220, w: 1.7, d: 0.8, scale: 0.9 },
  chair: { name: 'Chair', price: 60, w: 0.6, d: 0.6, scale: 0.6 },
  sofa: { name: 'Sofa', price: 520, w: 3.1, d: 1.5, scale: 0.65 },
  fridge: { name: 'Fridge', price: 680, w: 0.8, d: 0.8, scale: 0.6 },
  tv: { name: 'TV', price: 900, w: 1.8, d: 0.5, scale: 2.6 },
  plant: { name: 'Potted plant', price: 45, w: 1.0, d: 1.0, scale: 0.85 },
  lamp: { name: 'Floor lamp', price: 120, w: 0.6, d: 0.6, scale: 0.65 },
  shelf: { name: 'Wardrobe', price: 300, w: 1.1, d: 0.6, scale: 0.7 },
  rug: { name: 'Rug', price: 90, w: 2.1, d: 3.1, scale: 1 },
  // 下面这些没有现成模型，是拼出来的
  wall: { name: 'Partition wall', price: 260, w: 3.0, d: 0.3, scale: 1, prim: true },
  screen: { name: 'Folding screen', price: 180, w: 2.4, d: 0.5, scale: 1, prim: true },
  mahjong: { name: 'Games table', price: 450, w: 1.6, d: 1.6, scale: 1, prim: true },
  teatable: { name: 'Coffee table', price: 380, w: 1.8, d: 0.9, scale: 1, prim: true },
  rack: { name: 'Drying rack', price: 70, w: 1.8, d: 0.6, scale: 1, prim: true },
  fan: { name: 'Standing fan', price: 110, w: 0.7, d: 0.7, scale: 1, prim: true },
  bunk: { name: 'Metal bunk bed', price: 320, w: 2.1, d: 1.0, scale: 1, prim: true },
  dehum: { name: 'Dehumidifier', price: 240, w: 0.6, d: 0.5, scale: 1, prim: true },
  fishtank: { name: 'Fish tank', price: 420, w: 1.3, d: 0.6, scale: 1, prim: true },
  moneytree: { name: 'Money tree', price: 90, w: 0.7, d: 0.7, scale: 1, prim: true },
  // The catalog (furnCatalog.ts): 110 more block-art pieces across 12 categories
  ...NEW_FURN,
};
export const ROOM_ITEMS: Record<string,FurnDef> = {
  ...FURN,
  // An owned motorcycle can use a floor spot. It can only be bought at the dealership.
  ...Object.fromEntries(MOTORCYCLE_IDS.map(id => [id, {name:MOTORCYCLES[id].name, price:0, w:1, d:2.5, scale:1, prim:true}])),
};

export interface HomeDef { name: string; area: string; rent: number; comfort: number; desc: string; /** 政府廉租房：要有枫叶卡、轮候摇到号才能住 */ pub?: boolean }
export const HOMES: Record<string, HomeDef> = {
  bunk: { name: 'Finch Bunk Bed', area: 'North York · Finch West', rent: 200, comfort: -8, desc: 'A bunk in a shared room, paid by the week. Somewhere to land while you get your SIN and a bank account.' },
  qinghu: { name: 'Sheppard Basement Room', area: 'North York · Sheppard', rent: 500, comfort: 0, desc: 'A basement unit in a detached house, with half-height windows. Close to Stouffville line, and an hour each way to work downtown.' },
  baishizhou: { name: 'Parkdale Room', area: 'Old Toronto · Parkdale', rent: 800, comfort: 4, desc: 'A newcomer\'s first stop. A rented room in an old walk-up; the radiator clanks in the middle of the night.' },
  shangsha: { name: 'Spadina One-Bedroom', area: 'Downtown · Spadina', rent: 1500, comfort: 10, desc: 'A walk-up above a Chinatown BBQ shop, with the streetcar right outside and King West a short ride away.' },
  keji: { name: 'Liberty Village Shared Condo Room', area: 'Old Toronto · Liberty Village', rent: 2600, comfort: 16, desc: 'A new condo building with an elevator and a gym. You fight two developers for the bathroom.' },
  bay: { name: 'Lakefront One-Bedroom', area: 'Downtown · Lakefront', rent: 6000, comfort: 28, desc: 'Floor-to-ceiling windows and the CN Tower lighting up at night. This is the condo life from the billboards.' },
  gongzu: { name: 'Community Housing Unit (TCHC)', area: 'Downtown · Regent Park', rent: 280, comfort: 14, desc: 'A Toronto Community Housing unit, at a fraction of market rent. Rental only; you need a PR card and a spot on the waitlist.', pub: true },
};

/** 每种住处的房间大小（宽 × 深）；view 表示有一整面落地窗 */
export const ROOMS: Record<string, { w: number; d: number; view?: boolean }> = {
  bunk: { w: 16, d: 16 },
  qinghu: { w: 18, d: 18 },
  baishizhou: { w: 20, d: 20 },
  shangsha: { w: 22, d: 22 },
  keji: { w: 24, d: 24 },
  bay: { w: 28, d: 28, view: true },
  gongzu: { w: 22, d: 22 },
};
export const roomOf = (home: string) => ROOMS[home] || ROOMS.baishizhou;
/** 扩建：自己买下的房可以加建，最多两次；每次宽、深各 +2，花房价的 4% */
export const EXT_MAX = 2, EXT_RATE = 0.04;
/** 算上扩建之后屋子有多大 */
export const roomSize = (home: string, ext = 0) => { const r = roomOf(home), n = Math.max(0, Math.min(EXT_MAX, Math.floor(+ext || 0))); return { ...r, w: r.w + 2 * n, d: r.d + 2 * n }; };
/** 买房：房价 = 周租 × 60；首付三成；剩下的连本带息分 40 周还（总利息 15%）。床位不卖 */
export const HOME_PRICE_X = 60, DOWN_RATE = 0.3, LOAN_WEEKS = 40, LOAN_INTEREST = 0.15;
export const homePrice = (id: string) => (HOMES[id] && HOMES[id].rent >= 300 ? HOMES[id].rent * HOME_PRICE_X : 0);
export interface MissionDef { name: string; reward: number }
export const MISSIONS: Record<string, MissionDef> = {
  eat: { name: 'Eat a proper meal', reward: 30 }, work: { name: 'Work a shift', reward: 60 }, chat: { name: 'Say something to a neighbour (shout / chat room / DM)', reward: 40 },
  post: { name: 'Make a post on Chirp', reward: 40 }, decorate: { name: 'Place a piece of furniture at home', reward: 50 }, shower: { name: 'Take a shower', reward: 20 },
  ai: { name: 'Chat with Maple', reward: 30 }, hqb: { name: 'Make a trip to Pacific Mall', reward: 50 }, village: { name: 'Take a walk back in Parkdale', reward: 30 }, save: { name: 'Deposit some money at the bank', reward: 40 },
};
export const CHECKIN = [50, 60, 80, 100, 120, 150, 500];

export const GEMS: { riddle: string; place: string; district: DistrictId }[] = [
  { riddle: 'Fries, a burger and a pop under the golden arches.', place: 'mcd', district: 'dongmen' },
  { riddle: 'The biggest market on the strip. Every tiny counter has a supplier behind it.', place: 'market', district: 'hqb' },
  { riddle: 'First and last up front. At the start of the month, someone with a ring of keys comes knocking.', place: 'home', district: 'village' },
  { riddle: 'Lit up 24 hours a day. This is where the cup noodles, the ketchup chips and the lottery tickets live.', place: 'store', district: 'village' },
  { riddle: 'General labour, shop clerk, courier: one sheet of paper covered in ways to make money.', place: 'jobs', district: 'village' },
  { riddle: 'Tapioca, half sugar, less ice. There\'s always a lineup.', place: 'tea', district: 'zhongying' },
  { riddle: 'A couch somebody else left at the curb is the first piece of furniture in your place.', place: 'shop', district: 'village' },
];

export interface EventDef { name: string; text: string; sms?: [string, string]; money?: number; rent?: number; noWork?: boolean; need?: Partial<Record<Need, number>>; wageX?: number; /** 节日：不参加随机抽，按日子固定出现 */ fest?: boolean }
/** 每天早上可能发生的事（都来自真实的多伦多生活） */
export const EVENTS: Record<string, EventDef> = {
  typhoon: { name: 'Blizzard warning', text: 'Blizzard warning: forty centimetres overnight. Schools and offices are closed and the streetcars are stuck. No work today. Shovel the steps and stay in.', noWork: true, sms: ['Toronto Weather', '[Toronto Weather] A blizzard warning is in effect. The city has declared a major snow event. Please stay off the roads.'] },
  huinan: { name: 'Freezing rain', text: 'Freezing rain. Every sidewalk is a sheet of ice, branches are coming down, and you slid most of the way to the streetcar stop.', need: { hygiene: -15, fun: -8 } },
  rentup: { name: 'Rent increase notice', text: 'A notice from your landlord, Mrs. Kowalski, is taped to the door: an above-guideline increase. Starting next week, your rent is up $50.', rent: 50, sms: ['Mrs. Kowalski (Landlord)', 'Dear, the boiler and the roof cost me a fortune this year. Starting next week it\'s fifty dollars more. I\'m sorry about that.'] },
  rentdown: { name: 'Rent negotiable', text: 'More units are sitting empty around here. You talked it over with the landlord and got $40 off the rent.', rent: -40, sms: ['Mrs. Kowalski (Landlord)', 'All right, all right. You\'re a good tenant, so I\'ll take forty dollars off. Just pay on time.'] },
  ebike: { name: 'Parking ticket', text: 'You parked your motorcycle on the sidewalk and got a ticket from a by-law officer. Fine: $50.', money: -50 },
  goldup: { name: 'Gold jumps again', text: 'The gram price on the big screen in Little India jumped again. Half your feed is showing off wedding bangles; the other half regrets not buying last month.', need: { fun: 4, social: 4 } },
  seafeast: { name: 'Team dinner at the Port Lands', text: 'Your team lead won a project bonus and took a carload of you to the Port Lands Fish Market: lobster, pickerel, a mountain of fries. You ate until you had to hold the wall on the way out.', need: { hunger: 35, social: 14, fun: 10 } },
  artopen: { name: 'Art show opens at the Guild', text: 'A new show opened at the Guild gallery, and the studio artists have work hanging in it too. The park is twice as busy as usual.', need: { fun: 8 } },
  hatfest: { name: 'Unionville Festival', text: 'Main St Unionville is closed to cars for the village festival: a parade, a band at the bandstand, and free ice cream samples.', need: { fun: 8, social: 6 } },
  metro: { name: 'GO Train delay', text: '"Attention customers on Lakeshore West: we are experiencing a delay." Shuttle buses are running. You got to work forty minutes late and already tired.', need: { energy: -10, fun: -5 } },
  bonus: { name: 'GST/HST credit', text: 'The quarterly GST/HST credit landed in your account: $88. Thank you, CRA.', money: 88, sms: ['Bay Street Bank', '[Bay Street Bank] Your account ending in 8848 received a deposit of $88.00 from CANADA FED.'] },
  lychee: { name: 'Peach season', text: 'Ontario peaches are in: baskets from Niagara at the fruit stand downstairs, three bucks each. You ate four standing at the sink.', need: { hunger: 12, fun: 8 } },
  rain: { name: 'Rainfall warning', text: 'Heavy rain. Delivery rates double, and today\'s shift pays 20% more.', wageX: 1.2 },
  mom: { name: 'A message from Mom', text: 'Mom messaged to ask whether you\'re eating well in Toronto.', need: { social: 15 }, sms: ['Mom', 'Sweetie, is it cold in Toronto? Do you have a proper winter coat? Don\'t pinch every penny. Eat properly.'] },
  qingzu: { name: 'Renoviction next door', text: 'The building next door got renoviction notices. A lot of people are dragging suitcases around looking for rooms, and your building filled up overnight.', need: { fun: -4 } },
  longzhou: { name: 'Three days of rain', text: 'It has rained three days straight. Every curb on Queen St is an ankle-deep puddle, and a passing streetcar soaked your shoes.', need: { hygiene: -10, fun: -6 } },
  kaigong: { name: 'Office hockey pool', text: 'You joined the office hockey pool without knowing a thing about hockey, and won this week\'s pot: $20.', money: 20, need: { social: 8 }, sms: ['The boss', 'Beginner\'s luck! Pool money is on your desk. Same picks next week?'] },
  huajie: { name: 'Leafs game night', text: 'You watched the Leafs game at a sports bar with your roommate. Wings and a pitcher: your half was $38. They lost in overtime, and somehow you had a great time anyway.', money: -38, need: { fun: 18, social: 8 } },
  mooncake: { name: 'Timbits at work', text: 'Someone brought a 40-pack of Timbits to work. You got there before the good ones were gone.', need: { hunger: 15, fun: 4 } },
  nowater: { name: 'Water off in Parkdale', text: 'They\'re working on the pipes, so the whole building has no water for a day. To wash up, you buy jugs of water at the corner store downstairs.', need: { hygiene: -18 }, sms: ['Mrs. Kowalski (Landlord)', 'To all tenants: the plumber is here today, water is off until 8 tonight. Thank you for your patience.'] },
  roach: { name: 'Raccoon standoff', text: 'Toronto raccoons can open a green bin. Last night you faced off with a big one on the porch until two. It won.', need: { energy: -10, fun: -6 } },
  shuang11: { name: 'Black Friday crunch', text: 'Black Friday has every warehouse and parcel depot in the GTA working overtime. Today\'s shift pays 15% more.', wageX: 1.15 },
  heat: { name: 'Heat warning', text: 'A string of 34-degree days, with the humidex over 40. The company handed out $50 in heat pay. Five minutes outside, two hours of sweating.', money: 50, need: { energy: -6 } },
  marathon: { name: 'Marathon road closure', text: 'Bloor St is closed for the marathon and the streetcars are on detour. You walked three kilometres to work.', need: { energy: -8, fun: 4 } },
  laoxiang: { name: 'Dinner with friends from back home', text: 'Your group chat of friends from back home set up a dinner: $45 each after splitting the bill and the tip. You talked until ten.', money: -45, need: { hunger: 30, social: 22, fun: 10 } },
  coupon: { name: 'Tax refund', text: 'You filed your taxes on time, and the CRA sent back a small refund: $30.', money: 30 },
  soup: { name: 'Pierogi from the landlord', text: 'Mrs. Kowalski made a mountain of pierogi and sent a plate to every floor.', need: { hunger: 15, social: 10 }, sms: ['Mrs. Kowalski (Landlord)', 'Dear, I made pierogi. There\'s a plate by your door. Eat them while they\'re hot.'] },
  drip: { name: 'Clanking radiator', text: 'The radiator banged and hissed like someone hitting a pipe with a wrench, all night long.', need: { energy: -8 } },
  // ── 节日：每九天轮到一个（见 festivalOf），不参加上面的随机抽 ──
  f_spring: { name: 'Christmas', fest: true, text: 'Christmas and Boxing Day. The streets are quiet, the windows are full of lights, and the ones who couldn\'t fly home are sharing a potluck in the building. Mom sent $188. Work today pays double.', money: 188, need: { social: 20, fun: 10 }, wageX: 2, sms: ['Mom', 'Sweetie, if you can\'t come home this year, that\'s all right. Eat well and stay warm. Use the money to buy yourself proper winter boots.'] },
  f_duanwu: { name: 'Victoria Day', fest: true, text: 'The Victoria Day long weekend, the unofficial start of summer. Someone on your street is barbecuing for the whole block, and there are fireworks at Ashbridges Bay tonight.', need: { hunger: 30, fun: 10 }, wageX: 1.5 },
  f_midautumn: { name: 'Thanksgiving', fest: true, text: 'Thanksgiving. The maples have turned, half the building has gone to somebody\'s family dinner, and the landlord gave every unit a slice of pumpkin pie.', need: { hunger: 15, social: 18, fun: 12 }, wageX: 1.5, sms: ['Mrs. Kowalski (Landlord)', 'Happy Thanksgiving, dear. I left pumpkin pie on your doorknob. Even on your own out here, you should celebrate.'] },
  f_national: { name: 'Canada Day', fest: true, text: 'Canada Day. There\'s a concert at Nathan Phillips Square, red-and-white flags all down the street, and fireworks at Ashbridges Bay tonight. Everyone who isn\'t working has gone to the lake. Work today pays double.', need: { fun: 15 }, wageX: 2 },
  f_reading: { name: 'The Ex', fest: true, text: 'The CNE is on: the Ex, the last blast of summer. Midway rides, deep-fried everything, the air show overhead. You won $50 at a midway game.', money: 50, need: { fun: 12 } },
  f_dongzhi: { name: 'Lunar New Year', fest: true, text: 'Lunar New Year. Lion dances on Spadina and at Pacific Mall, firecrackers, lineups out the door at every BBQ shop. A co-worker brought dumplings and oranges for everyone, and you went home full.', need: { hunger: 25, fun: 10, social: 8 } },
  overtime: { name: 'Late-night overtime', text: 'You worked until eleven last night; the shawarma place downstairs still had its lights on. $60 extra in overtime pay.', money: 60, need: { energy: -12 } },
  teambuild: { name: 'Company team-building', text: 'Dragged out to Rouge Beach for weekend team-building. "Voluntary", but there\'s a group photo to prove you came. The lake really is beautiful, though.', need: { fun: 10, social: 12, energy: -12 }, sms: ['Office Admin', '[Team-building] Meet in front of the office at 7 a.m. Saturday for Rouge Beach. It\'s voluntary (we will take attendance). Bring sunscreen.'] },
  gangche: { name: 'Cross-border shoppers', text: 'The loonie is low, so weekend visitors up from Buffalo have packed the Eaton Centre. The wait for a table is over an hour.', need: { fun: -6, energy: -4 } },
  bluesky: { name: 'Toronto blue', text: 'The sky is a brilliant blue today and your feed is flooded with photos. Go for a walk by the lake after work.', need: { fun: 10 } },
  milktea: { name: 'Second bubble tea half price', text: 'The new bubble tea place downstairs has the second cup at half price, so you and a co-worker split an order. Half sugar, less ice.', money: -9, need: { fun: 8, social: 5, hunger: 5 } },
  jiugai: { name: 'Development notice', text: 'A development application sign went up at the corner: a thirty-storey condo. Everyone in the building is asking how much longer they can stay.', need: { fun: -8 }, sms: ['Mrs. Kowalski (Landlord)', 'Dear, nothing is settled with the developer, so don\'t worry for now. If I ever sell, you will hear it from me first, and you have your rights as a tenant.'] },
  daxin: { name: 'Friend lost a bidding war', text: 'Your friend lost another bidding war: twenty offers on a semi, and it went way over asking. You went out for a late-night bite and a rant about home prices. Afterwards you quietly checked your own savings.', need: { social: 10, fun: -4, hunger: 12 } },
};

/** 今天的天气：平常日子按季节走（十天一季，从秋天开始：秋、冬、春、夏），碰上暴风雪、暴雨、冻雨这些事件就跟着事件走。多伦多只有两个季节：冬天，和修路的季节 */
export const SEASONS = ['Fall', 'Winter', 'Spring', 'Summer'] as const;
export const seasonOf = (day: number) => SEASONS[Math.floor(Math.max(0, Math.floor(day)) / 10) % 4];
export function weatherOf(day: number, eventId: string | null): { icon: string; temp: number; text: string } {
  const special: Record<string, { icon: string; temp: number; text: string }> = {
    typhoon: { icon: '🌨️', temp: -12, text: 'Blizzard warning: schools closed, major TTC delays' }, rain: { icon: '🌧️', temp: 14, text: 'Rainfall warning: the Don Valley Parkway may close' },
    longzhou: { icon: '🌧️', temp: 11, text: 'Rain on and off, three showers a day' }, huinan: { icon: '🧊', temp: -1, text: 'Freezing rain: icy roads, ice hanging on the branches' },
    heat: { icon: '🥵', temp: 34, text: 'Heat warning: feels like 40, five minutes outside and you sweat for two hours' },
  };
  if (eventId && special[eventId]) return special[eventId];
  const d = Math.max(0, Math.floor(day)), season = seasonOf(d), roll = (d * 7 + 3) % 8;
  const by: Record<(typeof SEASONS)[number], { base: number; kinds: { icon: string; text: string }[] }> = {
    Fall: { base: 7, kinds: [{ icon: '🍁', text: 'Sunny, the maples have turned red' }, { icon: '⛅', text: 'Cloudy, bring a jacket morning and evening' }, { icon: '☀️', text: 'Sunny, breezy by the lake' }, { icon: '🌦️', text: 'Showers that pass quickly' }, { icon: '⛅', text: 'Cloudy, with a sunset glow in the evening' }] },
    Winter: { base: -13, kinds: [{ icon: '❄️', text: 'Light snow, salt on the roads' }, { icon: '☁️', text: 'Overcast, feels like minus twenty' }, { icon: '☀️', text: 'Sunny and bitterly crisp' }, { icon: '🌨️', text: 'Flurries, remember to shovel the front step' }, { icon: '☁️', text: 'Overcast, dark by 4:30 in the afternoon' }] },
    Spring: { base: 5, kinds: [{ icon: '🌦️', text: 'Sun and rain, and the melting snow has left mud everywhere' }, { icon: '⛅', text: 'Cloudy, the cherry blossoms are out in High Park' }, { icon: '☀️', text: 'Sunny, finally time to shed the parka' }, { icon: '🌧️', text: 'Light rain, and construction season has begun' }, { icon: '⛅', text: 'Cloudy, breezy by the lake' }] },
    Summer: { base: 23, kinds: [{ icon: '☀️', text: 'Sunny, strong UV' }, { icon: '⛅', text: 'Cloudy and muggy' }, { icon: '☀️', text: 'Sunny, with a nice lake breeze' }, { icon: '🌦️', text: 'Afternoon thunderstorm, over in twenty minutes' }, { icon: '⛅', text: 'Cloudy, with a sunset glow in the evening' }] },
  };
  return { ...by[season].kinds[(d * 3 + 1) % 5], temp: by[season].base + roll };
}
/** 节日按日子轮：每九天一个，六个节日轮着来。返回这一天是什么节（事件 id），平常日子返回 null */
const FEST_ORDER = ['f_spring', 'f_duanwu', 'f_midautumn', 'f_national', 'f_reading', 'f_dongzhi'];
export function festivalOf(day: number): string | null { const d = Math.floor(day); return d > 0 && d % 9 === 8 ? FEST_ORDER[Math.floor(d / 9) % FEST_ORDER.length] : null; }
/** 等级：经验越多等级越高，每升一级得一个天赋点 */
export const levelOf = (xp: number) => Math.floor(Math.sqrt(Math.max(0, xp) / 3));
/** 天赋：花天赋点换的永久加成 */
export const PERKS: Record<string, { name: string; icon: string; desc: string; max: number }> = {
  thrift: { name: 'Penny-Wise', icon: '🧾', desc: 'Eating at shops costs 6% less per level', max: 3 },
  tough: { name: 'Tough', icon: '🔋', desc: 'Each shift costs 3 less Energy (per level)', max: 3 },
  raise: { name: 'Smooth Operator', icon: '💼', desc: 'Pay +4% per level', max: 5 },
  quick: { name: 'Quick Learner', icon: '📚', desc: 'Skills grow faster, +15% per level', max: 3 },
  trade: { name: 'Business Sense', icon: '🧮', desc: 'Business and company income +8% per level', max: 5 },
  green: { name: 'Green Thumb', icon: '🌿', desc: 'Balcony vegetables sell for 20% more per level', max: 2 },
};
/** 阳台菜园：几个泡沫箱，种什么、几天熟、卖多少 */
export const POTS = 4;
export const CROPS: Record<string, { name: string; icon: string; seed: number; days: number; sell: number; desc: string }> = {
  cong: { name: 'Basil', icon: '🌿', seed: 5, days: 2, sell: 22, desc: 'The easiest to grow. Pinch off the tops and it grows right back.' },
  baicai: { name: 'Kale', icon: '🥬', seed: 8, days: 3, sell: 42, desc: 'Shrugs off a cold snap. The more you pick, the more it grows.' },
  lajiao: { name: 'Hot peppers', icon: '🌶️', seed: 10, days: 4, sell: 64, desc: 'Scotch bonnets. Your roommate from Jamaica nods in approval.' },
  tomato: { name: 'Cherry tomatoes', icon: '🍅', seed: 15, days: 5, sell: 98, desc: 'They need a cage, and a south-facing balcony to turn sweet. Plant after Victoria Day.' },
};
/** 上班的三种干法：摸鱼省力但钱少，卷起来钱多经验多但很伤 */
export type WorkStyle = 'slack' | 'normal' | 'grind';
export const STYLES: Record<WorkStyle, { name: string; icon: string; pay: number; energy: number; fun: number; xp: number; desc: string }> = {
  slack: { name: 'Slack off', icon: '🐟', pay: 0.85, energy: 14, fun: 2, xp: 3, desc: 'Paid washroom breaks; drag everything out. 85% pay, but it isn\'t tiring' },
  normal: { name: 'Normal pace', icon: '🙂', pay: 1, energy: 22, fun: 10, xp: 4, desc: 'Do what needs doing and clock out on time' },
  grind: { name: 'Grind', icon: '🔥', pay: 1.2, energy: 30, fun: 18, xp: 6, desc: 'Take on extra work and the boss notices. 20% more pay, 50% more experience, and you\'re nearly wiped out' },
};
/** 这些工作上班不答题，而是打螺丝：传送带上的零件到位时按下去 */
export const SCREW_JOBS = ['line'];
export const SCREW_N = 10;
/** 这些工作上班是手打柠檬茶：每杯要捶够数，不多不少；一班做几杯、每杯捶几下、每杯限时几秒 */
export const MASH_JOBS = ['tea'];
export const MASH_CUPS = 3, MASH_HITS = 12, MASH_SECS = 5;
/** 一杯捶了 n 下算几分：刚好满分，差一下六成，差得多两成 */
export const mashScore = (n: number) => (n === MASH_HITS ? 1 : Math.abs(n - MASH_HITS) === 1 ? 0.6 : 0.2);
/** 打螺丝的成绩（0–1）换成工资倍数：一颗没打中八五折，全中一点三倍 */
export const screwPay = (score: number) => 0.85 + 0.45 * Math.max(0, Math.min(1, Number.isFinite(score) ? score : 0));
/** 爱心驿站：身上的钱少于这个数才能领免费盒饭 */
export const FREEFOOD_UNDER = 50;
/** 摆摊小游戏：摆多少秒、卖满几单算满分、被城管抓到罚多少。卖得越多收入越高（0.5–1.5 倍） */
export const STALL_SECS = 16, STALL_FULL = 12, STALL_FINE = 40;
export const stallPay = (sold: number) => 0.5 + Math.max(0, Math.min(STALL_FULL, Number.isFinite(sold) ? sold : 0)) / STALL_FULL;
/** 摊上卖的东西 */
export const STALL_GOODS = ['🧦 Socks, 3 pairs for $10', '📱 Phone cases', '🔌 Charging cables', '🎀 Hair clips', '🕶️ Sunglasses', '🧢 Caps', '🧸 Plushies', '💍 Trinkets'];
/** 车站名：普通话、粤语（繁体字写）、英语。多伦多的车上只报英语；这里三种都留着，站台的牌子上用 */
export const STATIONS: Partial<Record<DistrictId, [string, string, string]>> = {
  village: ['Parkdale', 'Parkdale', 'Parkdale'], hqb: ['Pacific Mall', 'Pacific Mall', 'Pacific Mall'], tech: ['Liberty Village', 'Liberty Village', 'Liberty Village'], cbd: ['Queen', 'Queen', 'Queen'],
  bay: ['Harbourfront', 'Harbourfront', 'Harbourfront Centre'], dongmen: ['King', 'King', 'King'], longhua: ['Finch', 'Finch', 'Finch'], meisha: ['Woodbine Beach', 'Woodbine Beach', 'Woodbine Beach'],
  shekou: ['Port Credit', 'Port Credit', 'Port Credit'], oct: ['Dupont', 'Dupont', 'Dupont'], airport: ['Pearson Airport', 'Pearson Airport', 'Pearson Airport'], dapeng: ['Pickering', 'Pickering', 'Pickering'], dafen: ['Guild', 'Guild', 'Guildwood'], nantou: ['Distillery', 'Distillery', 'Distillery District'], zhongying: ['Spadina', 'Spadina', 'Spadina'], gankeng: ['Unionville', 'Unionville', 'Unionville'], shuibei: ['Gerrard', 'Gerrard', 'Gerrard'], yantian: ['Cherry St', 'Cherry St', 'Cherry Street'],
};
/** 每日心愿：小人每天想做的一件事。kind 是发生了哪一类事（吃了什么、做了什么、搭了话、摆了家具、种了菜），id 是具体哪一样 */
export const WISH_XP = 3;
export const WISHES: { id: string; icon: string; text: string; how: string; ok: (kind: string, id: string) => boolean }[] = [
  { id: 'tea', icon: '🍋', text: 'Craving a bubble tea', how: 'Buy one at a bubble tea shop', ok: (k, id) => k === 'food' && FOODS[id]?.at === 'tea' },
  { id: 'treat', icon: '🍲', text: 'Craving a really good meal', how: 'Eat something over $40 at a shop', ok: (k, id) => k === 'food' && (FOODS[id]?.price || 0) >= 40 },
  { id: 'yumcha', icon: '🫖', text: 'Feel like going for dim sum', how: 'Meet a friend for dim sum at St. Lawrence Market', ok: (k, id) => (k === 'act' && id === 'yumcha') || (k === 'food' && (FOODS[id]?.at === 'yumcha' || FOODS[id]?.at === 'eat')) },
  { id: 'sea', icon: '🌊', text: 'Want some fresh air by the lake', how: 'Harbourfront, Port Credit or Woodbine Beach: do something by the water', ok: (k, id) => k === 'act' && ['sunset', 'jog', 'bike', 'nightrun', 'harbor', 'surf', 'cruise', 'seawalk', 'watchport', 'swim', 'beach', 't_jiaochang'].includes(id) },
  { id: 'chat', icon: '💬', text: 'Want someone to talk to', how: 'Strike up a chat with a passerby or a neighbour on the street', ok: (k, id) => k === 'mark' && id === 'talk' },
  { id: 'sweat', icon: '💦', text: 'Want to work up a sweat', how: 'The gym, a night run or paddleboarding all count', ok: (k, id) => k === 'act' && ['gym', 'jog', 'nightrun', 'surf', 'bike', 't_wutong', 't_yangtai', 't_bijia'].includes(id) },
  { id: 'learn', icon: '📖', text: 'Want to learn something new', how: 'Take a class at night school, or study at the university', ok: (k, id) => k === 'act' && (id.startsWith('c_') || ['study', 'read', 'solder', 'class', 't_library', 't_factory'].includes(id)) },
  { id: 'show', icon: '🎆', text: 'Want to see something lively', how: 'Casa Loma, the CN Tower, a ball game, an art show or plane-watching all count', ok: (k, id) => k === 'act' && ['u_game', 'lightshow', 'park', 'coaster', 'expo', 'planes', 'fortwalk', 't_prints', 't_dafen', 't_hakka', 't_teavalley', 't_aquarium', 't_nantou', 't_zhongying', 't_birds', 't_temple', 'artshow', 'yamen', 'zyhistory', 'bell', 'makehat', 'weiwu', 'goldlook', 'watchport', 't_wheel', 't_deck', 't_uptown', 't_factory', 't_expo', 't_szu'].includes(id) },
  { id: 'nest', icon: '🛋️', text: 'Want something new for the room', how: 'Buy a piece of furniture and set it up', ok: (k) => k === 'furn' },
  { id: 'grow', icon: '🌱', text: 'Want to grow something', how: 'Plant a vegetable in the balcony garden', ok: (k) => k === 'plant' },
  { id: 'quiz', icon: '📝', text: 'Want to test my Toronto slang', how: 'Take today\'s quiz in "Toronto Slang" on the phone', ok: (k) => k === 'quiz' },
  { id: 'nb', icon: '🏘️', text: 'Want a word with a neighbour', how: 'Find a neighbour you know and chat face to face', ok: (k) => k === 'nb' },
  { id: 'new', icon: '🧭', text: 'Want to go somewhere new', how: 'Collect a new stamp: go into a place you\'ve never entered, or a neighbourhood you\'ve never walked', ok: (k) => k === 'stamp' },
];
/* 心愿按日子轮着来，靠的是“总数和下面那个 7 互质”。现在是 13 个；以后要加，别加到 7 的倍数（比如 14），不然只会轮到其中几个 */
/** 第 day 天的心愿（每天固定一个，按日子轮着来） */
export const wishOf = (day: number) => WISHES[((Math.floor(day) * 7 + 3) % WISHES.length + WISHES.length) % WISHES.length];
/** 义工：每做一次算几个小时；移民积分里每 4 小时算 1 分，最多 10 分 */
export const VOL_HOURS = 2, VOL_PER_POINT = 4, VOL_MAX_POINTS = 10;
/** 打车：比地铁贵，但快 */
export const TAXI_FEE = 28, TAXI_MINS = 9;
/** OHIP：交过CPP的人去家庭诊所看病，报销六成 */
export const YIBAO_RATE = 0.6;
/** 综合险：保一个礼拜。看病全报，罚款和意外破财赔一半 */
export const INS_FEE = 68, INS_DAYS = 7;
/** 小额贷：一次只能借一笔，七天后连本带息自动扣；扣不到就滚到下一期，利息照算 */
export const DEBT_RATE = 0.06, DEBT_DAYS = 7, DEBT_OPTIONS = [500, 1000, 3000, 5000];
/** 还不上时利滚利的上限 */
export const DEBT_CAP = 12000;
/** 开公司：注册费、要多少生意等级、最多雇几个人、招一个人的费用、每人每天的工资和带来的营收、每天的办公室租金 */
export const CO = { fee: 20000, needBiz: 4, maxStaff: 8, hire: 500, wage: 150, min: 170, max: 310, office: 200 };

/** 性格：开局选两个 */
export const TRAITS: Record<string, { name: string; icon: string; desc: string }> = {
  hustle: { name: 'Hustler', icon: '💰', desc: 'Pay +10%' },
  foodie: { name: 'Foodie', icon: '🍜', desc: 'Food fills you up 20% more' },
  night: { name: 'Night Owl', icon: '🌙', desc: 'Energy drops 30% slower at night' },
  social: { name: 'Social Butterfly', icon: '🗣️', desc: 'Chatting gives +50% Social' },
  gym: { name: 'Gym Rat', icon: '💪', desc: 'Fitness grows 50% faster' },
  nerd: { name: 'Tech Geek', icon: '💻', desc: 'Tech grows 50% faster' },
  clean: { name: 'Neat Freak', icon: '🫧', desc: 'Hygiene drops 35% slower' },
  chill: { name: 'Easygoing', icon: '🍵', desc: 'Fun drops 30% slower, but pay -10%' },
};
/** 梦想：达成后有一大笔奖励 */
export const DREAMS: Record<string, { name: string; desc: string }> = {
  house: { name: 'Get on the Property Ladder', desc: 'Buy a home of your own, or reach a net worth of $100,000' },
  boss: { name: 'Be My Own Boss', desc: 'Become a Pacific Mall Booth Owner' },
  coder: { name: 'Join Big Tech', desc: 'Become a Liberty Village Developer' },
  friends: { name: 'Friends All Over Toronto', desc: 'Add 5 friends' },
  cozy: { name: 'Make the Rental a Home', desc: 'Fill your place with 10 pieces of furniture' },
  hukou: { name: 'Get PR status', desc: 'Go to night school, pay into CPP, and get PR through immigration points' },
};
/** 多出来的房子出租：每周收到这套房周租的几成 */
export const LET_RATE = 0.7;
/** 定期存款：存多少天、到期多给多少、最少存多少、最多同时几笔 */
export const FIXED_DAYS = 7, FIXED_RATE = 0.02, FIXED_MIN = 1000, FIXED_MAX = 5;
/** 个税：一个班应发超过这个数的部分，交一成 */
export const TAX_FREE = 300, TAX_RATE = 0.1;
/** 正规工作的工资条：个人交CPP 5%、RRSP 5%；公司再往RRSP账户里配 5% */
export const SHEBAO_RATE = 0.05, GJJ_RATE = 0.05;
/** 升职：在同一份工作上满这么多个班升一级，每级工资 +10% */
export const PROMOTE_AT = [8, 20], JOB_LEVELS = ['', 'Senior ', 'Lead '];
/** Parking cost per drive. */
export const PARKING_FEE = 8;
/* 2026-11-27：4S 店里摆的是丰田、奥迪、宝马、奔驰（名字跟着 brands.ts 的 REAL_BRANDS 走，关掉就是不带品牌的叫法）。
   编号 mini / suv / lux 是老存档里就有的，不能改；audi、bmw 是新加的两档 */
export const CARS: Record<string, { name: string; price: number; mood: number; desc: string }> = {
  mini: { name: carName('mini'), price: 18000, mood: 3, desc: 'Two doors, four seats, easy to park. Plenty for groceries and pickups.' },
  suv: { name: carName('suv'), price: 68000, mood: 6, desc: 'Lots of room. Take your friends out to Pickering on the weekend.' },
  audi: { name: carName('audi'), price: 128000, mood: 8, desc: 'Quiet inside, with a roomy back seat. It looks good picking up clients.' },
  bmw: { name: carName('bmw'), price: 158000, mood: 9, desc: 'It goes exactly where you point it. The most fun to drive.' },
  lux: { name: carName('lux'), price: 198000, mood: 10, desc: 'Zero to a hundred in three-something seconds. Parked outside in Liberty Village, it turns a lot of heads.' },
  /* 2026-11-28, the big showroom: three more models between the old steps. Body, colour and spec sheet are in carModels.ts; the price breakdown is in carShop.ts */
  ev: { name: carName('ev'), price: 42000, mood: 4, desc: 'Quiet, clever and cheap to run. The commuter\'s favourite on the Gardiner.' },
  minivan: { name: carName('minivan'), price: 52000, mood: 4, desc: 'Eight seats and sliding doors. Hockey practice, a Costco run and the whole family to the cottage.' },
  pickup: { name: carName('pickup'), price: 88000, mood: 6, desc: 'A bed that takes a canoe and a cord of firewood. Built for the drive up to Muskoka.' },
};
/** 骑手跑单：一趟跑多少秒；送几单算“正常发挥”（拿满这一班的工资），再多按比例加，封顶 1.8 倍 */
export const RIDE_SECS = 75, RIDE_PAR = 5, RIDE_MAX_X = 1.8;
/** 街坊跑腿：路人拜托的小忙。place 是要去的场所；district 不填表示哪个片区的这种店都行 */
export const ERRANDS: Record<string, { ask: string; task: string; place: string; district?: DistrictId; reward: number; thanks: string }> = {
  water: { ask: 'Hey buddy, could you grab me a bottle of water from the convenience store? My feet hurt and I can\'t walk.', task: 'Pick up a bottle of water at the convenience store for a neighbour', place: 'store', reward: 15, thanks: 'Water delivered. The old man insisted on pressing fifteen bucks into your hand.' },
  rice: { ask: 'Could you pick me up a burger and fries to go? I\'m watching the stall and can\'t leave.', task: 'Pick up a takeout meal at the restaurant for the stall owner', place: 'mcd', reward: 20, thanks: 'Meal delivered. The stall owner says: "Thanks a lot. Next time you come by, you get a discount."' },
  pills: { ask: 'Dear, could you pick up my blood pressure pills at the walk-in clinic? The sidewalks are too icy for me.', task: 'Pick up an elderly neighbour\'s prescription at the walk-in clinic', place: 'clinic', reward: 30, thanks: 'Prescription delivered. She held your hand and thanked you three times.' },
  cable: { ask: 'My phone cable\'s broken. Could you go to Pacific Mall and get me one? I\'ll pay you back, of course.', task: 'Get a data cable at the Pacific Mall electronics market', place: 'market', district: 'hqb', reward: 45, thanks: 'The booth boss had one ready for you in thirty seconds. Errand fee earned.' },
  bankq: { ask: 'Could you ask at the bank for me whether the money sent from back home has come in yet?', task: 'Ask at the bank about a transfer for a co-worker', place: 'bank', reward: 25, thanks: 'The teller said the money came in yesterday. Your co-worker breathed a sigh of relief.' },
  book: { ask: 'This book is due. Could you drop it off at the university library on your way?', task: 'Return a library book at the university for someone', place: 'trip_szu', reward: 30, thanks: 'Book returned, and not overdue.' },
  noodle: { ask: 'Could you pick me up a burger? I missed lunch.', task: 'Pick up a burger at McDonald\'s near St. Lawrence Market', place: 'mcd', district: 'dongmen', reward: 25, thanks: 'The burger was still warm. He sat on the curb and finished it in three bites.' },
};
/** 一天最多接几个跑腿 */
export const ERRANDS_PER_DAY = 3;
/** 开派对的三档排场：花多少钱、来的客人每人涨多少（娱乐 / 社交） */
export const PARTY: Record<number, { name: string; cost: number; fun: number; social: number; desc: string }> = {
  1: { name: 'Casual hangout', cost: 60, fun: 18, social: 16, desc: 'Chips, pop and a deck of cards' },
  2: { name: 'Potluck', cost: 180, fun: 26, social: 24, desc: 'Everyone brings a dish: jollof rice, pierogi, biryani, butter tarts' },
  3: { name: 'Housewarming feast', cost: 480, fun: 36, social: 34, desc: 'A roast turkey, tourtière, a two-four of beer, plus a cake' },
  // 4 往上是订场地：不在家里办，客人来了看到的是场地
  4: { name: 'Big karaoke room', cost: 380, fun: 44, social: 36, desc: 'A private karaoke room downtown: snack platter, pitchers, and Céline and Shania until your voice gives out' },
  5: { name: 'Lakeside lawn', cost: 880, fun: 50, social: 46, desc: 'A lakeside lawn in Pickering: balloon arch, long table, BBQ. Wide-open views' },
  6: { name: 'Banquet hall dinner', cost: 1680, fun: 56, social: 60, desc: 'Three tables in a banquet hall: prime rib, roast chicken, a dessert table. Invite all the family and friends' },
};
/** 订的场地长什么样：大小、墙和地的颜色、有没有墙 */
export const VENUES: Record<number, { kind: 'ktv' | 'lawn' | 'hall'; w: number; d: number; wall: string; floor: string; open?: boolean }> = {
  4: { kind: 'ktv', w: 14, d: 14, wall: '#2a1f4a', floor: '#1c1830' },
  5: { kind: 'lawn', w: 18, d: 18, wall: '#ffffff', floor: '#7cb342', open: true },
  6: { kind: 'hall', w: 18, d: 18, wall: '#8e2323', floor: '#a31515' },
};
/** 群里能约的局：做什么、默认去哪个片区 */
export const PLANS: Record<string, { name: string; icon: string; where: DistrictId }> = {
  food: { name: 'Late-night bite', icon: '🍢', where: 'dongmen' }, hotpot: { name: 'Potluck dinner', icon: '🍲', where: 'village' }, tea: { name: 'Dim sum', icon: '🍵', where: 'cbd' },
  hike: { name: 'Walk Queen\'s Park', icon: '⛰️', where: 'cbd' }, ktv: { name: 'Karaoke', icon: '🎤', where: 'dongmen' }, beach: { name: 'Go to the lake', icon: '🏖️', where: 'meisha' },
  sports: { name: 'Park pickup game', icon: '🏀', where: 'ballcourt' },
  walk: { name: 'Lake Ontario stroll', icon: '🚶', where: 'bay' }, bar: { name: 'Grab a drink', icon: '🍺', where: 'shekou' }, shop: { name: 'Browse Pacific Mall', icon: '🔌', where: 'hqb' },
};
/** 宠物：领养费、每天的口粮钱 */
export type PetKind = 'cat' | 'dog' | 'bird';
export const PETS: Record<PetKind, { name: string; icon: string; price: number; food: number; color: string; accent: string; desc: string; names: string[] }> = {
  cat: { name: 'Orange tabby', icon: '🐱', price: 300, food: 8, color: '#e8973a', accent: '#c9742a', desc: 'Adopted from the shelter. No walks needed; it keeps itself busy and owns the radiator.', names: ['Maple', 'Poutine', 'Nugget', 'Mittens'] },
  dog: { name: 'Rescue mutt', icon: '🐶', price: 500, food: 12, color: '#d9b77a', accent: '#8a6a3a', desc: 'Smart, easygoing, loyal. Remember the dog licence, and a leash when you go out.', names: ['Lucky', 'Buddy', 'Timbit', 'Moose'] },
  bird: { name: 'Budgie', icon: '🦜', price: 150, food: 4, color: '#7cc24a', accent: '#f2c230', desc: 'Wakes you up in the morning, and now and then copies you saying "double-double".', names: ['Loonie', 'Chirpy', 'Lemon', 'Blue Jay'] },
};
/** 出租屋的墙面颜色和地板（第一种是自带的，不要钱） */
export const WALLS: Record<string, { name: string; color: string; price: number }> = {
  cream: { name: 'Cream (included)', color: '#ead9b6', price: 0 }, white: { name: 'Plain white', color: '#f4f2ec', price: 80 }, blue: { name: 'Mist blue', color: '#c9dff0', price: 120 },
  green: { name: 'Sage green', color: '#d3e6cb', price: 120 }, pink: { name: 'Cream pink', color: '#f4d5dc', price: 120 }, grey: { name: 'Concrete grey', color: '#c9cdd2', price: 120 }, dark: { name: 'Dark green', color: '#3f5e55', price: 180 },
  navy: { name: 'Navy feature wall', color: '#34476a', price: 180 }, terracotta: { name: 'Terracotta', color: '#d08a6a', price: 150 }, butter: { name: 'Butter yellow', color: '#f2e2a4', price: 120 },
};
export const FLOORS: Record<string, { name: string; cols: string[]; price: number }> = {
  wood: { name: 'Light wood floor (included)', cols: ['#c9a06a', '#c2975f', '#d0a872', '#bd915a'], price: 0 },
  walnut: { name: 'Walnut floor', cols: ['#7a5236', '#70492f', '#84593b', '#6a442b'], price: 260 },
  tile: { name: 'White tile', cols: ['#eceff1', '#e3e7ea', '#f1f3f4', '#e6eaed'], price: 200 },
  cement: { name: 'Polished concrete', cols: ['#a7abb0', '#a1a5aa', '#adb1b6', '#9da1a6'], price: 160 },
  tatami: { name: 'Tatami', cols: ['#cfc58a', '#c8be82', '#d5cb92', '#c3b97c'], price: 300 },
  greyoak: { name: 'Grey-washed oak', cols: ['#b8afa4', '#aea597', '#c1b9ae', '#a69d90'], price: 280 },
  maple: { name: 'Canadian maple hardwood', cols: ['#e2c393', '#d9b885', '#e8cb9c', '#d3b07c'], price: 340 },
};
/** 送给好友的礼物：对方收下后生效 */
export const GIFTS: Record<string, { name: string; icon: string; price: number; need: Partial<Record<Need, number>> }> = {
  tea: { name: 'Double-double and Timbits', icon: '☕', price: 12, need: { fun: 10, hunger: 4, social: 6 } },
  rice: { name: 'Peameal bacon sandwich', icon: '🥪', price: 18, need: { hunger: 50, social: 6 } },
  oyster: { name: 'Wing platter', icon: '🍗', price: 48, need: { hunger: 30, fun: 15, social: 8 } },
  flower: { name: 'A bouquet', icon: '💐', price: 66, need: { fun: 25, social: 15 } },
  cake: { name: 'Birthday cake', icon: '🎂', price: 88, need: { hunger: 30, fun: 30, social: 15 } },
};
/** 亲密度的称呼 */
export function closeLabel(v: number): string { return v >= 80 ? 'Best buddy' : v >= 50 ? 'Old friend' : v >= 25 ? 'Friend' : v >= 8 ? 'Acquaintance' : 'Just met'; }
/** 学历：夜校一级一级读上去 */
export const EDU = ['High school or less', 'College diploma', 'Bachelor\'s degree'];
/** 夜校课程：下标 = 现在的学历 */
export const COURSES = [{ name: 'Part-time college diploma', lessons: 8, fee: 120 }, { name: 'Degree completion', lessons: 12, fee: 180 }];
/** 不给交CPP的零工 */
export const NO_SHEBAO = ['daily', 'flyer', 'site']; /* 工地小工按天记工，不走工资条 */
/** 正规工作每上满几个班算交了一个月CPP（游戏里时间是压缩的） */
export const SHIFTS_PER_MONTH = 6;
/** 移民需要的积分 */
export const HUKOU_NEED = 100;
/** 落脚点：开局选一个 */
export const STARTS: Record<string, { home: string; cash: number }> = {
  bunk: { home: 'bunk', cash: 3000 }, qinghu: { home: 'qinghu', cash: 2600 }, baishizhou: { home: 'baishizhou', cash: 2200 },
};

// ── 片区 ──
/** 能逛的街（片区） */
export type StreetId = 'village' | 'hqb' | 'tech' | 'cbd' | 'bay' | 'dongmen' | 'longhua' | 'meisha' | 'shekou' | 'oct' | 'airport' | 'dapeng' | 'dafen' | 'nantou' | 'zhongying' | 'gankeng' | 'shuibei' | 'yantian' | 'hk';
export const STREET_IDS: StreetId[] = ['village', 'hqb', 'tech', 'cbd', 'bay', 'dongmen', 'longhua', 'meisha', 'shekou', 'oct', 'airport', 'dapeng', 'dafen', 'nantou', 'zhongying', 'gankeng', 'shuibei', 'yantian', 'hk'];
export const isStreet = (d: string): d is StreetId => (STREET_IDS as string[]).includes(d);
/** 人能站在里面的所有地方：街，加上地标场景（spots.ts） */
export type DistrictId = StreetId | SpotId;
/** 给每个地标算一样东西，拼成一张按地标编号查的表 */
const forSpots = <T,>(f: (s: Spot) => T) => Object.fromEntries(SPOT_LIST.map((s) => [s.id, f(s)])) as Record<SpotId, T>;
/** 要过境才能去的地方（地铁到不了） */
export const ABROAD: DistrictId[] = ['hk'];
/** 办美国签证的工本费；过一次关的花费（过境 + 过境大巴）和时间 */
export const PERMIT_FEE = 80, BORDER_FEE = 45, BORDER_MINS = 70;
export const DISTRICTS: Record<DistrictId, { name: string; line: string; blurb: string }> = {
  village: { name: 'Parkdale', line: '504 streetcar · Parkdale', blurb: 'Old walk-ups, rooming houses and basements: where new immigrants first land' },
  hqb: { name: 'Pacific Mall', line: 'GO train · Milliken', blurb: 'The biggest Chinese indoor mall in North America: one tiny booth right next to another' },
  tech: { name: 'Liberty Village', line: '504 streetcar · Liberty Village', blurb: 'Offices in converted factories, packed with tech companies, lights still on at ten at night' },
  cbd: { name: 'Financial District', line: 'Lakeshore West · Queen', blurb: 'City Hall, Queen\'s Park and the bank towers of Bay Street' },
  bay: { name: 'Harbourfront', line: '509 streetcar · Harbourfront', blurb: 'Bike, watch the lake, watch the CN Tower light up' },
  dongmen: { name: 'St. Lawrence Market', line: 'Lakeshore West · King', blurb: 'A two-hundred-year-old market: snacks, deli counters and the Saturday farmers\' market' },
  longhua: { name: 'North York', line: 'Lakeshore West · Finch', blurb: 'North York Centre: condo and office towers along Yonge, Mel Lastman Square, Korean restaurants, the job centre and Finch Station' },
  meisha: { name: 'Woodbine Beach', line: '501 streetcar · Woodbine', blurb: 'A free beach on the lake, shoulder to shoulder on summer weekends' },
  shekou: { name: 'Port Credit', line: 'GO train · Port Credit', blurb: 'A lakeside village main street: patios, the lighthouse, the marina and the old freighter at the harbour mouth' },
  oct: { name: 'Casa Loma', line: 'Lakeshore West · Dupont', blurb: 'The castle on the hill and its old stables, the Baldwin Steps, the Spadina Museum and the grand houses around them: all families and tour buses on weekends' },
  airport: { name: 'Pearson Airport', line: 'UP Express · Pearson', blurb: 'Terminal 1. Some are leaving, some are coming home' },
  dapeng: { name: 'Pickering', line: 'GO train · Pickering', blurb: 'A small heritage main street, the pioneer museum village, and Frenchman\'s Bay down by the lake' },
  dafen: { name: 'Guild Park', line: 'GO train · Guild', blurb: 'Artists\' studios and a garden of stone columns and arches saved from demolished Toronto buildings, on top of the Bluffs' },
  nantou: { name: 'Distillery District', line: '504 streetcar · Distillery Loop', blurb: 'Victorian brick distillery buildings and cobblestone lanes: old workshops side by side with cafés and galleries' },
  zhongying: { name: 'Chinatown', line: '510 streetcar · Spadina', blurb: 'Chinatown at Spadina and Dundas: BBQ shops, pho and fruit stands, at prices that beat the rest of downtown' },
  gankeng: { name: 'Unionville Main St', line: 'GO train · Unionville', blurb: 'The old main street in Markham: little shops in wooden houses, a pond, ice cream, and weekend crowds taking photos' },
  shuibei: { name: 'Little India', line: '506 streetcar · Gerrard', blurb: 'The India Bazaar on Gerrard: sari shops, sweets and chaat, and jewellers selling gold by the gram' },
  yantian: { name: 'Port Lands', line: 'Bus · Cherry St', blurb: 'Cherry St by the ship channel: a fish market and fish shacks, film studios, silos and lake freighters, and Cherry Beach at the end of the road' },
  hk: { name: 'Buffalo, USA', line: 'Cross-border bus · Buffalo station', blurb: 'Across the border is the US. The Outlets, hot wings and cheap gas' },
  ...forSpots((s) => ({ name: s.name, line: s.line, blurb: s.blurb })),
};

// ── 场所里能做的事 ──
export interface ActDef { name: string; sub: string; cost: number; mins: number; need?: Partial<Record<Need, number>>; skill?: [Skill, number]; xp?: number; text: string; needEnergy?: number }
export const ACTS: Record<string, ActDef> = {
  /* 地标场景里新写的动作（spots.ts） */ ...(SPOT_ACTS as unknown as Record<string, ActDef>),
  // 连锁小店里能做的事
  parcel: { name: 'Pick up a parcel', sub: 'Free, Fun +5', cost: 0, mins: 20, need: { fun: 5 }, text: 'You showed the delivery notice and waited while they dug through the shelves. It\'s a care package from Mom: snacks from home, with a pair of thick wool socks tucked into the gap.' },
  sendbox: { name: 'Send something back home', sub: 'Social +14, Fun +6', cost: 23, mins: 25, need: { social: 14, fun: 6 }, text: 'Two boxes of maple cookies, a bottle of maple syrup and a Blue Jays cap for Dad. You filled out the customs form and still knew the address back home by heart.' },
  chuan: { name: 'BBQ with co-workers', sub: 'Hunger +40, Fun +30, Social +22', cost: 68, mins: 100, need: { hunger: 40, fun: 30, social: 22, energy: -6 }, text: 'A platter of ribs and brisket, a plate of wings, a pitcher of draft. After griping about the boss, the talk turned to who is applying for PR and when. On the way out you agreed: same time next week.' },
  viewing: { name: 'See three places with an agent', sub: 'Free, Business +0.1', cost: 0, mins: 90, need: { fun: -4, energy: -8 }, skill: ['biz', 0.1], xp: 1, text: '"This one gets good light." "That one\'s near the GO train." "This one has laundry in the unit." After three places you\'ve learned one thing: cheap, near the GO train, no mice; you get two out of three at best.' },
  // 去一趟：大地图上那些不在街区里的地方。车费、来回的时间都算在里面了
  t_wutong: { name: 'Climb the Scarborough Bluffs', sub: 'Fitness +0.5, Fun +38, takes the whole afternoon', cost: 10, mins: 300, need: { fun: 38, energy: -34, hygiene: -22, hunger: -18 }, skill: ['fit', 0.5], xp: 2, text: 'The steps up the slope seem to go on forever. From the top of the Bluffs, the whole lake spreads out below you. Your legs are shaking and your heart is floating.', needEnergy: 45 },
  t_yangtai: { name: 'Hike the Caledon Hills', sub: 'Fitness +0.4, Fun +30', cost: 10, mins: 240, need: { fun: 30, energy: -28, hygiene: -18, hunger: -14 }, skill: ['fit', 0.4], xp: 2, text: 'You head up from the Grenadier Pond side, where there are fewer people than at the Bluffs. One gust of wind at the top and the smell of work blows right off you.', needEnergy: 40 },
  t_pigeon: { name: 'Pancake feast at the sugar shack', sub: 'Hunger +75, Fun +24', cost: 88, mins: 180, need: { hunger: 75, fun: 24, energy: -6 }, text: 'Pancakes, peameal bacon and baked beans, all swimming in maple syrup, then maple taffy poured on snow. One plate wasn\'t enough, so you ordered another. On the way back you picked up a can of syrup.' },
  t_corn: { name: 'Pick corn at Riverdale Farm', sub: 'Cooking +0.2, Fun +20', cost: 30, mins: 150, need: { fun: 20, energy: -12, hygiene: -8, hunger: 10 }, skill: ['cook', 0.2], xp: 1, text: 'Sweet corn picked and boiled on the spot, sweet without a grain of salt. Your downtown-raised co-worker found out for the first time how corn actually grows.' },
  t_prints: { name: 'Visit the McMichael Gallery', sub: 'Fun +26, Charisma +0.1', cost: 8, mins: 180, need: { fun: 26, social: 6, energy: -8 }, skill: ['talk', 0.1], xp: 1, text: 'Log walls and stone among the trees, and rooms of Group of Seven landscapes. You stood in front of one painting of a windswept pine for a long time.' },
  artshow: { name: 'See an art show', sub: 'Free, Fun +20, Charisma +0.1', cost: 0, mins: 60, need: { fun: 20, social: 4, energy: -4 }, skill: ['talk', 0.1], xp: 1, text: 'The show is new work by the artists who have studios here. One painting shows the Bluffs before dawn, the lake the colour of slate.' },
  t_dafen: { name: 'Walk the sculpture garden and studios', sub: 'Fun +24', cost: 0, mins: 90, need: { fun: 24, social: 4, energy: -6 }, xp: 1, text: 'Stone columns and carved arches from demolished bank buildings stand among the trees like a ruin. In the studios, a potter and a painter work with their doors open. You nearly bought a small landscape.' },
  t_paint: { name: 'Paint one with a studio artist', sub: 'Fun +38, Business +0.1', cost: 68, mins: 180, need: { fun: 38, energy: -10 }, skill: ['biz', 0.1], xp: 1, text: 'You followed the teacher and painted a wobbly pine tree over the lake, then took it home and hung it on your wall. The teacher said: you\'ve got the feel of it.' },
  t_temple: { name: 'Take a quiet walk in Edwards Gardens', sub: 'Fun +22, peace of mind', cost: 20, mins: 180, need: { fun: 22, social: 4, energy: -10 }, text: 'The garden sits down in a ravine, and it\'s busy. You tossed a coin in the fountain. What you wished for you can\'t say, but you came out feeling a lot more settled.' },
  goldlook: { name: 'Browse the gold counters', sub: 'Free, Fun +18, Business +0.1', cost: 0, mins: 60, need: { fun: 18, social: 4, energy: -6 }, skill: ['biz', 0.1], xp: 1, text: 'The clerk reels off prices like a menu: so much per gram, so much for the making, a bit more for the bridal sets. You slipped a 22-karat bangle onto your wrist, then took it off and handed it back.' },
  silverring: { name: 'Hammer a silver ring', sub: 'Fun +30, made by you', cost: 88, mins: 90, need: { fun: 30, energy: -8 }, text: 'The craftsman gave you a strip of silver and a small hammer. An hour of tapping, and the band came out a little crooked, but you made it yourself.' },
  pearl: { name: 'Pick out a string of pearls for Mom', sub: 'Fun +24, Social +14', cost: 160, mins: 60, need: { fun: 24, social: 14 }, text: 'The owner pulled a handful out of a drawer: "For your mom, you want this pinkish white." You sent a photo home. Mom replied: waste of money. Then she posted it on her feed.' },
  buyfish: { name: 'Pick your fish and get it cooked', sub: 'Hunger +80, Fun +30, best value with a few people', cost: 128, mins: 100, need: { hunger: 80, fun: 30, social: 10 }, text: 'A pickerel, a pound of shrimp, a dozen clams. The owner weighs it all and tips it into a bag: "Pan-fried, garlic butter, or battered. Cooking is extra." At the end you mopped up the butter with the last of the fries.' },
  dried: { name: 'Buy some smoked fish', sub: 'Fun +12, take it home for the week', cost: 45, mins: 30, need: { fun: 12, social: 4 }, text: 'Smoked whitefish, a side of smoked trout, a tub of pickled herring. The woman at the counter tossed in a lemon: "A young person cooking for themselves needs this."' },
  watchport: { name: 'Watch a lake freighter come through', sub: 'Free, Fun +18', cost: 0, mins: 40, need: { fun: 18 }, text: 'The lift bridge goes up, traffic stops, and the freighter slides down the ship channel with barely a ripple. The ship is longer than two football fields, and its next stop is down the Seaway.' },
  seawalk: { name: 'Walk a stretch of the lakeshore boardwalk', sub: 'Free, Fun +20, Fitness +0.2', cost: 0, mins: 70, need: { fun: 20, energy: -10, hygiene: -6 }, skill: ['fit', 0.2], xp: 1, text: 'The boardwalk hugs the water all the way to Woodbine Beach. The lake breeze is cool, and half the smell of work blows off you.', needEnergy: 20 },
  makehat: { name: 'Learn to make a straw hat', sub: 'Fun +28, Business +0.1', cost: 48, mins: 90, need: { fun: 28, energy: -8 }, skill: ['biz', 0.1], xp: 1, text: 'The straw nicked your hand twice, but the brim finally came out round. The teacher says her grandmother\'s generation wore these to every fall fair and church picnic in the county.' },
  weiwu: { name: 'Look around the heritage house', sub: 'Free, Fun +18, Charisma +0.1', cost: 0, mins: 50, need: { fun: 18, energy: -4 }, skill: ['talk', 0.1], xp: 1, text: 'Old timber beams, a stone hearth, family portraits on the wall. The volunteer giving the tour is in full pioneer costume and never once breaks character.' },
  t_hakka: { name: 'Have cream tea with scones', sub: 'Hunger +30, Fun +20', cost: 28, mins: 50, need: { fun: 20, hunger: 30 }, xp: 1, text: 'A pot of tea, two warm scones, jam and clotted cream on a flowered plate. The tea room is in the old parlour, and the floorboards creak every time someone gets up.' },
  t_teavalley: { name: 'A day at Bluffer\'s Park', sub: 'A whole day, Fun +55', cost: 130, mins: 360, need: { fun: 55, social: 8, energy: -24, hunger: -14 }, text: 'You walked the trail under the cliffs with the clouds sitting low over the lake. The bluffs rise in layers, like someone moved a piece of the coast to the edge of the city.', needEnergy: 30 },
  t_aquarium: { name: 'Ripley\'s Aquarium', sub: 'Fun +50', cost: 150, mins: 240, need: { fun: 50, social: 6, energy: -16 }, text: 'Through a whole wall of glass you watch a shark glide slowly past, then ride the moving walkway through the tunnel under the tank. The kid beside you screams louder than anyone, and you nearly do too.', needEnergy: 20 },
  t_birds: { name: 'Watch the birds at the Ferry Docks', sub: 'Free, Fun +22', cost: 0, mins: 90, need: { fun: 22, energy: -4 }, text: 'A cormorant dives and comes up with a fish. The man beside you, with a lens as long as your arm, whispers: I\'ve been shooting this one for three years.' },
  yamen: { name: 'See the distillery history exhibit', sub: 'Free, Fun +16, Charisma +0.1', cost: 0, mins: 50, need: { fun: 16, energy: -4 }, skill: ['talk', 0.1], xp: 1, text: 'The panel says this was once one of the biggest distilleries in the world. You step out, and right across the lane is a pour-over coffee shop.' },
  t_nantou: { name: 'Walk the cobblestone lanes end to end', sub: 'Free, Fun +22', cost: 0, mins: 80, need: { fun: 22, social: 6, hunger: -6, energy: -6 }, xp: 1, text: 'Victorian brick warehouses with the old iron signs still up. Half the doors are galleries, half are cafés opened by young people.' },
  t_szu: { name: 'Stroll around campus', sub: 'Free, Fun +20, Charisma +0.1', cost: 0, mins: 120, need: { fun: 20, social: 6, energy: -6 }, skill: ['talk', 0.1], xp: 1, text: 'Old trees and stone buildings all over campus. You sat on the lawn for a while, then slipped into half an open lecture. You didn\'t follow much, but it did you good.' },
  t_expo: { name: 'Visit a trade show', sub: 'Business +0.2, Fun +24, sore feet', cost: 30, mins: 240, need: { fun: 24, social: 8, energy: -16 }, skill: ['biz', 0.2], xp: 2, text: 'You walked from Hall 1 to the very last hall until your feet went numb. You collected a bag of business cards and samples, and back home the most useful thing turned out to be the tote bag.' },
  t_bijia: { name: 'Hike Sunnybrook', sub: 'Free, Fitness +0.2, Fun +20', cost: 0, mins: 120, need: { fun: 20, energy: -14, hygiene: -10 }, skill: ['fit', 0.2], xp: 1, text: 'Half an hour to the top of the ridge, with the downtown towers poking up in front of you. On the way down you lay on the grass for a while; someone nearby was flying a kite.', needEnergy: 30 },
  t_jiaochang: { name: 'Spend an afternoon at Frenchman\'s Bay', sub: 'Fun +42, lakeside B&B town', cost: 60, mins: 360, need: { fun: 42, social: 8, energy: -16, hygiene: -14 }, text: 'Colourful little houses side by side, and the beach right outside the door. You rented a paddleboard, stood up for three seconds and fell in.', needEnergy: 30 },
  t_wheel: { name: 'Ride the CNE Ferris Wheel', sub: 'Fun +45, half an hour a spin', cost: 150, mins: 120, need: { fun: 45, social: 8, energy: -6 }, text: 'The gondola climbs slowly to the top: the Humber Bay towers, the bridges along the shore, the lights across the water, all under your feet. Your legs are a bit wobbly when you get off.' },
  t_deck: { name: 'Go up to the CN Tower lookout', sub: 'Fun +40, the top of the city', cost: 200, mins: 120, need: { fun: 40, social: 6, energy: -6 }, text: 'The elevator reaches the top in under a minute. All of Toronto shrinks to a scale model, and you spend ages looking for the old walk-up you live in.' },
  t_revolve: { name: 'Tea at the Harbour Castle revolving restaurant', sub: 'Hunger +60, Fun +30', cost: 168, mins: 120, need: { hunger: 60, fun: 30, social: 8 }, text: 'The restaurant at the top turns slowly; over one pot of tea you get the full circle of the harbour and the city. The regulars say that back in the day, a meal up here was a big deal.' },
  t_library: { name: 'Spend an afternoon at the library', sub: 'Free, Tech +0.3, Fun +10', cost: 0, mins: 180, need: { fun: 10, energy: -8 }, skill: ['code', 0.3], xp: 1, text: 'You found a window seat. It\'s quiet, the Wi-Fi is fast, and everyone around you is studying for a licence exam or writing code. Half a book later, it\'s dark out.', needEnergy: 15 },
  t_uptown: { name: 'Browse Yonge-Eglinton Centre', sub: 'Fun +26, pick up a few things', cost: 60, mins: 150, need: { fun: 26, social: 8, energy: -8, hunger: 8 }, text: 'There\'s a rooftop terrace on top of the mall, with the midtown towers all around. You took twenty photos, had a bubble tea and bought nothing big.' },
  t_factory: { name: 'Tour the Oshawa plant showroom', sub: 'Free, Tech +0.2, Fun +18', cost: 0, mins: 240, need: { fun: 18, energy: -10 }, skill: ['code', 0.2], xp: 1, text: 'You joined a booked tour of the automaker\'s showroom: batteries, motors, a whole wall of patents. The guide says: people have been building cars here in Oshawa for over a hundred years.' },
  zyhistory: { name: 'Look at old photos of Chinatown', sub: 'Free, Fun +16, Charisma +0.1', cost: 0, mins: 50, need: { fun: 16, energy: -4 }, skill: ['talk', 0.1], xp: 1, text: 'The first Chinatown was over on Elizabeth Street, until it was cleared to build City Hall. The shops moved west to Spadina and Dundas, and for decades people have come here for groceries, herbs and gold jewellery.' },
  bell: { name: 'Add a card to the memory wall', sub: 'Fun +10', cost: 0, mins: 10, need: { fun: 10 }, text: 'You wrote down where you came from and the year you landed, and pinned the card up beside hundreds of others. An old man nearby says: remember how this street came to be.' },
  t_zhongying: { name: 'Pick up a taste of home', sub: 'Fun +22, cookies, medicated oil, skincare', cost: 40, mins: 60, need: { fun: 22, social: 4, energy: -8 }, text: 'One street, grocers on one side and herbal shops on the other, signs in three languages. You bought two tins of cookies and a bottle of medicated oil. It almost counts as a trip home.' },
  study: { name: 'Study at the library', sub: 'Free, Tech +0.3', cost: 0, mins: 90, need: { energy: -8, fun: -6 }, skill: ['code', 0.3], xp: 1, text: 'You ground through a tutorial for an hour and a half at a library desk.', needEnergy: 15 },
  park: { name: 'Buy a ticket into Casa Loma', sub: 'A whole afternoon, Fun +60', cost: 180, mins: 300, need: { fun: 60, social: 10, energy: -26, hunger: -10 }, text: 'In one afternoon you "toured" the towers, the secret passages and the stables. In the evening, the gardens light up.', needEnergy: 30 },
  coaster: { name: 'Climb the Norman Tower', sub: 'Fun +35', cost: 60, mins: 40, need: { fun: 35, energy: -8 }, text: 'A narrow spiral stair, round and round to the top of the castle. The whole city is laid out below you, all the way down to the lake.', needEnergy: 15 },
  expo: { name: 'See a show at the Stables Gallery', sub: 'Free, Fun +22', cost: 0, mins: 60, need: { fun: 22, social: 6 }, skill: ['talk', 0.1], text: 'A gallery in the castle\'s old stables, with the horses\' names still over the stalls. You didn\'t really get the art, but the photos look great.' },
  planes: { name: 'Watch the planes', sub: 'Free, Fun +20', cost: 0, mins: 30, need: { fun: 20 }, text: 'One after another. Who knows which one is carrying someone just arriving in Toronto.' },
  flyhome: { name: 'Fly home to see your parents', sub: 'Round-trip ticket, full Social', cost: 600, mins: 720, need: { social: 100, fun: 40, hunger: 60, energy: 20 }, text: 'Mom cooked a full table. Dad asked: "Are you getting used to the food in Toronto?" When you left, they stuffed a box of hometown treats into your hands.', needEnergy: 10 },
  fortwalk: { name: 'Visit Pickering Village', sub: 'Free, Fun +24', cost: 0, mins: 50, need: { fun: 24, social: 4 }, text: 'Log houses, a blacksmith\'s forge, a general store. This is what the towns around Toronto looked like in pioneer days.' },
  inn: { name: 'Stay a night at the Village Inn', sub: 'A quiet night in the old village, full Energy', cost: 180, mins: 480, need: { energy: 100, fun: 25, hygiene: 40 }, text: 'A B&B in a Victorian brick house on the old main street: a quilt on the bed and floorboards that creak. You slept straight through till morning.' },
  yumcha: { name: 'Meet a friend for dim sum', sub: 'Tea and two baskets all morning, Social +30', cost: 68, mins: 120, need: { hunger: 45, social: 30, fun: 18 }, text: 'Hot water, good tea. The old man at the next table read one newspaper all morning; the server topped up his pot five times.' },
  volunteer: { name: 'Volunteer two hours at the info booth', sub: 'Put on a red vest, give directions, hand out water. Social +22, logs volunteer hours', cost: 0, mins: 120, need: { social: 22, fun: 8, energy: -10 }, xp: 1, text: 'You gave three people directions and helped an old lady tap her PRESTO card. One person walked off, then turned back to say thanks.', needEnergy: 20 },
  flip: { name: 'Flip a batch of used phones', sub: '$300 stake; profit depends on Charisma and Business, and you might lose', cost: 300, mins: 120, need: { energy: -14, social: 6 }, skill: ['biz', 0.3], xp: 2, text: 'You bought three, wiped them clean, put on screen protectors and sold them to the booth next door.', needEnergy: 20 },
  film: { name: 'Apply screen protectors for a booth', sub: 'Piecework, one hour', cost: 0, mins: 60, need: { energy: -8, fun: -4 }, xp: 1, text: '$10 apiece, an hour of work, not a single bubble.', needEnergy: 12 },
  solder: { name: 'Learn to solder circuit boards', sub: 'Tech +0.4', cost: 30, mins: 60, need: { energy: -8, fun: 4 }, skill: ['code', 0.4], xp: 1, text: 'A soldering iron, rosin, a perfboard. The tech says: a joint should look like a little hill, not a steamed bun.', needEnergy: 15 },
  proto: { name: 'Build a product prototype', sub: 'Business +0.35. Pacific Mall: a prototype in three days', cost: 120, mins: 120, need: { energy: -12, fun: 8 }, skill: ['biz', 0.35], xp: 2, text: 'You drew a sketch, and three shops downstairs got you the case, the board and the battery. That\'s Pacific Mall.', needEnergy: 20 },
  nightrun: { name: 'Night-run 10 km with the run club', sub: 'Free, Fitness +0.4', cost: 0, mins: 50, need: { energy: -14, fun: 12, hygiene: -12 }, skill: ['fit', 0.4], xp: 1, text: 'From Sugar Beach to the Ferry Docks, with the lights across the water keeping you company the whole way.', needEnergy: 25 },
  lightshow: { name: 'Watch the CN Tower light show', sub: 'Free, Fun +30', cost: 0, mins: 40, need: { fun: 30, social: 8 }, text: 'On the hour, the tower and dozens of buildings around it light up together, and the lawn is packed with people.' },
  cruise: { name: 'Take a night cruise on Lake Ontario', sub: 'Fun +45', cost: 128, mins: 90, need: { fun: 45, social: 12, energy: -6 }, text: 'The boat leaves Port Credit, loops past the Humber Bay Arch Bridge and comes back. City lights on one side, dark open lake on the other.' },
  surf: { name: 'Rent a paddleboard', sub: 'Fitness +0.3, Fun +38', cost: 80, mins: 80, need: { fun: 38, energy: -18, hygiene: -10 }, skill: ['fit', 0.3], text: 'You fall off every three seconds. The instructor says: that actually counts as talent.', needEnergy: 25 },
  freefood: { name: 'Take a meal from the community fridge', sub: 'Free. Only with under $50 on you, once a day', cost: 0, mins: 20, need: { hunger: 45, energy: 4 }, text: 'One meat, one veg, a bowl of soup. The volunteer says: "Take your time. Everybody needs a hand sometime."' },
  c_yue: { name: 'English conversation class', sub: 'Charisma +0.4', cost: 60, mins: 60, need: { energy: -6, fun: 6, social: 8 }, skill: ['talk', 0.4], xp: 1, text: 'Tonight\'s lesson was small talk. The whole class practised: "Cold enough for you?" "Can\'t complain, eh."', needEnergy: 15 },
  c_code: { name: 'Intro to coding class', sub: 'Tech +0.4', cost: 80, mins: 60, need: { energy: -8, fun: -2 }, skill: ['code', 0.4], xp: 1, text: 'Your first line of code ran, and "Hello, Toronto" printed on the screen.', needEnergy: 15 },
  c_cook: { name: 'Home cooking class', sub: 'Cooking +0.4, and you eat too', cost: 60, mins: 60, need: { energy: -4, hunger: 30, fun: 8 }, skill: ['cook', 0.4], xp: 1, text: 'You learned butter tarts. The instructor says: runny or firm, raisins or no raisins, every family in Ontario will argue about it.', needEnergy: 15 },
  c_biz: { name: 'Small business class', sub: 'Business +0.4', cost: 90, mins: 60, need: { energy: -8, fun: -2 }, skill: ['biz', 0.4], xp: 1, text: 'How to register a business, when to charge HST, what to keep for the CRA. You took three pages of notes.', needEnergy: 15 },
  read: { name: 'Read for fun', sub: 'Free, Fun +18', cost: 0, mins: 45, need: { fun: 18 }, text: 'You flipped through a novel and your mind settled.' },
  gym: { name: 'Lift for an hour', sub: 'Fitness +0.3, work up a sweat', cost: 15, mins: 60, need: { energy: -18, hygiene: -20, fun: 6 }, skill: ['fit', 0.3], text: 'After leg day, you\'re shaking on the stairs.', needEnergy: 25 },
  jog: { name: 'Jog along the lake', sub: 'Free, Fitness +0.15, Fun +15', cost: 0, mins: 40, need: { energy: -12, hygiene: -12, fun: 15 }, skill: ['fit', 0.15], text: 'The lake breeze blows the workday right off you.', needEnergy: 20 },
  sunset: { name: 'Watch the skyline', sub: 'Free, Fun +25', cost: 0, mins: 30, need: { fun: 25, social: 4 }, text: 'You watch the ferries cross the lake beneath the CN Tower.' },
  bike: { name: 'Rent a bike for a loop', sub: 'Fun +30', cost: 5, mins: 45, need: { fun: 30, energy: -8 }, skill: ['fit', 0.1], text: 'Kilometres of waterfront trail. A great ride.' },
  walk: { name: 'Walk in the park', sub: 'Free, Fun +14', cost: 0, mins: 30, need: { fun: 14 }, text: 'A city within a park, they say: walk anywhere and you end up in one.' },
  dating: { name: 'Join the newcomers\' meetup', sub: 'Free, Social +18', cost: 0, mins: 40, need: { social: 18, fun: 6 }, text: 'Name tags and coffee in paper cups. Everyone asks the same thing: "So, how long have you been in Canada?" You traded numbers with two people.' },
  climb: { name: 'Walk Queen\'s Park', sub: 'Free, Fitness +0.15, skyline view', cost: 0, mins: 50, need: { energy: -10, fun: 22, hygiene: -8 }, skill: ['fit', 0.15], text: 'From the top of the hill, the whole skyline is laid out in front of you.', needEnergy: 15 },
  ktv: { name: 'Karaoke for two hours', sub: 'Fun +45, Social +12', cost: 48, mins: 120, need: { fun: 45, social: 12, energy: -8 }, text: 'You sang "Bohemian Rhapsody" until your voice cracked.' },
  movie: { name: 'See a movie', sub: '$45, Fun +38', cost: 45, mins: 130, need: { fun: 38, energy: 4 }, text: 'Halfway through the popcorn, the lights go down. For two hours, you don\'t think about rent.' },
  popcorn: { name: 'Buy popcorn and wait for your show', sub: '$22, Fun +10, Hunger +8', cost: 22, mins: 20, need: { fun: 10, hunger: 8 }, text: 'Twenty minutes until the show. The whole lobby smells of sweet popcorn.' },
  grocery: { name: 'Push a cart and shop for the week', sub: '$90, Hunger +30, Hygiene +15', cost: 90, mins: 50, need: { hunger: 30, hygiene: 15, fun: 6 }, text: 'Bagged milk, bread, eggs, laundry detergent, and a tray of chicken thighs on sale. The bags left red marks on your hands on the way home.' },
  tasting: { name: 'Do a lap of the sample booths', sub: 'Free, Hunger +12', cost: 0, mins: 20, need: { hunger: 12, fun: 6 }, text: 'One perogy, a little cup of yogurt, a cube of the new cheddar. The sample lady says: want to take a pack home, dear?' },
  tyre: { name: 'Patch and pump your e-bike tire', sub: '$15', cost: 15, mins: 20, need: { fun: 2 }, text: 'The mechanic pushes the tube into a basin of water; where it bubbles is the hole. Patched in five minutes, good to go.' },
  watchfix: { name: 'Squat nearby and watch the mechanic', sub: 'Free, Fitness +0.1', cost: 0, mins: 30, need: { fun: 6 }, skill: ['fit', 0.1], text: 'The mechanic talks while he turns a screw: bikes are like people, a small problem left too long becomes a big one.' },
  netbar: { name: 'Team up at the Gaming Lounge', sub: 'Fun +35', cost: 12, mins: 90, need: { fun: 35, energy: -6 }, text: 'Five losses in a row, but happy.' },
  mahjong: { name: 'Play a few rounds of board games', sub: 'Fun +28, Social +15 (for fun, no money)', cost: 10, mins: 80, need: { fun: 28, social: 15 }, text: 'Ten bucks for the table. Three hours of Catan and euchre, and you still don\'t fully understand euchre.' },
  haircut: { name: 'Wash, cut and blow-dry', sub: 'Hygiene +30, Fun +8', cost: 35, mins: 40, need: { hygiene: 30, fun: 8 }, text: 'The barber asks: "So, you watch the game last night?"' },
  clinic: { name: 'See a doctor at the walk-in clinic', sub: 'Energy +25, a little tune-up', cost: 40, mins: 50, need: { energy: 25, hygiene: 10 }, text: 'The doctor says: sleep earlier, drink more water, and get your flu shot.' },
  harbor: { name: 'Ride the shuttle to see the Falls', sub: 'Free, Fun +30', cost: 0, mins: 40, need: { fun: 30, social: 5 }, text: 'Twenty minutes up the road on the free outlet shuttle, and there it is: the roar, the mist on your face, and Canada on the far bank.' },
  souvenir: { name: 'Buy some souvenirs', sub: 'Cookies and wing sauce to share with coworkers. Social +14', cost: 120, mins: 25, need: { social: 14, fun: 8 }, text: 'The cashier asks: "Need a bag? Ten cents each."' },
  hk: { name: 'Cross-border shopping run for coworkers', sub: 'Front $200, 3 hours round trip, earn a small fee, Business +0.3', cost: 200, mins: 180, need: { energy: -18, fun: 6 }, skill: ['biz', 0.3], xp: 2, text: 'You crossed the border with two huge bags, shoulders rubbed red.', needEnergy: 25 },
  stall: { name: 'Run a market stall', sub: '$60 stake, 3 hours; profit depends on Charisma and Business', cost: 60, mins: 180, need: { energy: -20, social: 10, hygiene: -10 }, skill: ['biz', 0.25], xp: 2, text: '"By-law\'s coming!" Luckily, not today.', needEnergy: 25 },
  temple: { name: 'Look over the counters', sub: 'Free, Fun +16', cost: 0, mins: 30, need: { fun: 16 }, text: 'Chowder, peameal bacon, butter tarts, fish straight out of the fryer. You look at everything twice before you pick.' },
  swim: { name: 'Swim in the lake', sub: 'Free, Fitness +0.2, Fun +28', cost: 0, mins: 50, need: { fun: 28, energy: -14, hygiene: -15 }, skill: ['fit', 0.2], text: 'The lake is cold, but so refreshing.', needEnergy: 20 },
  sunbath: { name: 'Zone out on the beach', sub: 'Free, Fun +18, Energy +6', cost: 0, mins: 40, need: { fun: 18, energy: 6 }, text: 'Think about nothing. Listen to the waves.' },
  rinse: { name: 'Take a shower', sub: 'Full Hygiene', cost: 5, mins: 15, need: { hygiene: 100 }, text: 'Rinsed off all the sand.' },
  request: { name: 'Request a song from the band', sub: 'Fun +22, the whole room sings along', cost: 30, mins: 20, need: { fun: 22, social: 10 }, text: 'You requested a Tragically Hip song. At the first chords, half the bar was on its feet.' },
  tipband: { name: 'Tip the band', sub: 'Social +24, Charisma +0.15', cost: 88, mins: 15, need: { social: 24, fun: 12 }, skill: ['talk', 0.15], text: 'The singer raised a glass to you over the crowd: "Thanks, buddy! This next one\'s for you."' },
  openmic: { name: 'Get up and sing one', sub: 'Free, Charisma +0.3, takes guts', cost: 0, mins: 30, need: { fun: 26, social: 18, energy: -8 }, skill: ['talk', 0.3], xp: 1, text: 'Open mic night. You blanked on the chorus, and someone in the crowd picked it up for you.', needEnergy: 15 },
  drink: { name: 'Grab a drink', sub: 'Fun +30, Social +16', cost: 58, mins: 90, need: { fun: 30, social: 16, energy: -6 }, text: 'The singer is doing a Gordon Lightfoot song. Half the bar knows every word.' },
  sendhome: { name: 'Send money home', sub: 'Social +30, peace of mind', cost: 200, mins: 15, need: { social: 30, fun: 8 }, text: 'Mom sent a voice message: "Keep it for yourself. Stop sending money."' },
  ticket: { name: 'Check flights home', sub: 'Free, Social +8', cost: 0, mins: 10, need: { social: 8 }, text: 'Christmas flights: the cheap seats were gone the minute they went on sale.' },
  bunk: { name: 'All-nighter at the Gaming Lounge', sub: 'Energy +45, Hygiene -15', cost: 8, mins: 420, need: { energy: 45, hygiene: -15, fun: 10 }, text: 'You slept on the keyboard all night. Your neck is a bit stiff.' },
  /* 接驳大巴站的两件事（2026-11-27）：看车往哪开、坐着等一班 */
  busboard: { name: 'Glance at the departure board', sub: 'Free, Fun +4', cost: 0, mins: 5, need: { fun: 4 }, text: 'Rows of lit-up lines on the departure board: back to Pickering GO Station, out to Rouge Beach. The one to the lake always fills up first.' },
  buswait: { name: 'Sit and wait for the next bus', sub: 'Free, Energy +8', cost: 0, mins: 20, need: { energy: 8 }, text: 'The people beside you carry swim rings and beach bags, all talking about which beach to hit. The bus pulls in, and you still haven\'t decided whether to get on.' },
  temp: { name: 'Take a cash day job', sub: 'Haul freight 6 hours, $130 paid on the spot', cost: 0, mins: 360, need: { energy: -34, hygiene: -20, fun: -8 }, skill: ['fit', 0.2], xp: 2, text: 'A day\'s work, a day\'s pay, in cash. Just don\'t let it become the only kind of work you do.', needEnergy: 40 },
};
/** 改形象的地方：改哪一项、多少钱 */
export const LOOK_SHOPS: Record<string, { part: 'shirt' | 'pants' | 'hair'; price: number; label: string }[]> = {
  clothes: [{ part: 'shirt', price: 39, label: 'New top' }, { part: 'pants', price: 49, label: 'New pants' }],
  hair: [{ part: 'hair', price: 30, label: 'Dye your hair' }],
};
export interface PlaceDef { name: string; icon: string; acts?: string[]; foods?: string; jobs?: string[]; special?: 'home' | 'shop' | 'bank' | 'metro' | 'board' | 'ebike' | 'school' | 'civic' | 'pet' | 'port' | 'hkport' | 'cars' | 'house'; look?: string; note?: string }
export const PLACE_DEFS: Record<string, PlaceDef> = {
  // ── 连锁小店：招牌和说明在 brands.ts（REAL_BRANDS 关掉后换成不带品牌的写法） ──
  mixue: { name: chainSign('mixue'), icon: CHAINS.mixue.icon, foods: 'mixue', jobs: ['tea'], note: chainNote('mixue') },
  shaxian: { name: chainSign('shaxian'), icon: CHAINS.shaxian.icon, foods: 'shaxian', note: chainNote('shaxian') },
  lamian: { name: chainSign('lamian'), icon: CHAINS.lamian.icon, foods: 'lamian', note: chainNote('lamian') },
  huangmen: { name: chainSign('huangmen'), icon: CHAINS.huangmen.icon, foods: 'huangmen', note: chainNote('huangmen') },
  sanjin: { name: chainSign('sanjin'), icon: CHAINS.sanjin.icon, foods: 'sanjin', note: chainNote('sanjin') },
  wallace: { name: chainSign('wallace'), icon: CHAINS.wallace.icon, foods: 'wallace', note: chainNote('wallace') },
  zhengxin: { name: chainSign('zhengxin'), icon: CHAINS.zhengxin.icon, foods: 'zhengxin', note: chainNote('zhengxin') },
  malatang: { name: chainSign('malatang'), icon: CHAINS.malatang.icon, foods: 'malatang', note: chainNote('malatang') },
  mcd: { name: chainSign('mcd'), icon: CHAINS.mcd.icon, foods: 'mcd', note: chainNote('mcd') },
  luckin: { name: chainSign('luckin'), icon: CHAINS.luckin.icon, foods: 'luckin', jobs: ['barista'], note: chainNote('luckin') },
  heytea: { name: chainSign('heytea'), icon: CHAINS.heytea.icon, foods: 'heytea', jobs: ['tea'], note: chainNote('heytea') },
  muwu: { name: chainSign('muwu'), icon: CHAINS.muwu.icon, foods: 'muwu', acts: ['chuan'], note: chainNote('muwu') },
  mdw: { name: chainSign('mdw'), icon: CHAINS.mdw.icon, foods: 'mdw', note: chainNote('mdw') },
  fruit: { name: chainSign('fruit'), icon: CHAINS.fruit.icon, foods: 'fruit', note: chainNote('fruit') },
  qdm: { name: chainSign('qdm'), icon: CHAINS.qdm.icon, note: chainNote('qdm') },
  cainiao: { name: chainSign('cainiao'), icon: CHAINS.cainiao.icon, acts: ['parcel'], jobs: ['sort', 'courier'], note: chainNote('cainiao') },
  sf: { name: chainSign('sf'), icon: CHAINS.sf.icon, acts: ['sendbox'], jobs: ['courier', 'sort'], note: chainNote('sf') },
  leyoujia: { name: chainSign('leyoujia'), icon: CHAINS.leyoujia.icon, special: 'house', acts: ['viewing'], jobs: ['agent'], note: chainNote('leyoujia') },
  trip_wutong: { name: 'Scarborough Bluffs', icon: '⛰️', acts: ['t_wutong'], note: 'The tallest cliffs on the Toronto shore. Bring enough water and food, and stay back from the edge.' },
  trip_yangtai: { name: 'Caledon Hills', icon: '🌲', acts: ['t_yangtai'], note: 'The big hills northwest of the city, good for a long hike.' },
  trip_guangming: { name: 'Riverdale Farm', icon: '🐄', acts: ['t_pigeon', 't_corn'], note: 'Cows, fresh milk, sweet corn, and a sugar shack in maple season. It\'s an hour\'s ride out, and worth it.' },
  trip_guanlan: { name: 'McMichael Gallery', icon: '🖼️', acts: ['t_prints'], note: 'A log-and-stone gallery in the woods, known for its Canadian landscape paintings.' },
  artshop: { name: 'Galleries · Studios', icon: '🎨', acts: ['t_dafen', 't_paint'], note: 'Artists and craftspeople have worked here since the 1930s. Painters, potters, carvers: watch them work, or try it yourself.' },
  artmuseum: { name: 'Clark Centre for the Arts', icon: '🏛️', acts: ['artshow'], note: 'The arts centre at the park entrance, with galleries and studios. Free admission.' },
  trip_xianhu: { name: 'Edwards Gardens', icon: '🌷', acts: ['t_temple'], note: 'A garden down in a ravine, next to the botanical garden. Walking in is free; the fare is the only cost.' },
  goldmkt: { name: 'Gold Jewellers', icon: '💍', acts: ['goldlook', 'silverring', 'pearl'], note: 'The jewellers of the Gerrard India Bazaar: 22-karat bangles, bridal sets, pearls. The gold price is on the big screen at the door and changes every day; the making charge is extra, so ask first.' },
  artjobs: { name: 'Studio Job Board', icon: '📋', special: 'board', jobs: ['painter', 'designer', 'cs'] },
  jewjobs: { name: 'Jewellers\' Job Board', icon: '📋', special: 'board', jobs: ['jewel', 'sales', 'cs', 'streamer'] },
  sitejobs: { name: 'Construction Job Board', icon: '📋', special: 'board', jobs: ['site', 'crane', 'daily'] },
  plantjobs: { name: 'Power Plant Job Board', icon: '📋', special: 'board', jobs: ['plant', 'elec', 'guard'] },
  waterjobs: { name: 'Water Plant Job Board', icon: '📋', special: 'board', jobs: ['water', 'elec'] },
  tradejobs: { name: 'Trading Co. Job Board', icon: '📋', special: 'board', jobs: ['trade', 'trademgr', 'ecom', 'sales'] },
  /* 能进去上班的公司（2026-11-27）：屋里是工位、会议室、实验台（venues.ts） */
  /* 2026-11-29：商场里的两处、北约克的汽修厂 */
  estatedesk: { name: 'Property Management Office', icon: '🏢', acts: ['parcel'], jobs: ['guard'], note: 'The front desk signs in visitors, takes parcels and logs repair requests. This month\'s building notices are on the wall.' },
  cinema: { name: 'Cineplex Cinemas Empress Walk', icon: '🎬', acts: ['movie', 'popcorn'], jobs: ['usher'], note: 'The cinema on the top floor: lit-up posters, the smell of sweet popcorn. Book early for good weekend seats.' },
  supermarket: { name: 'Supermarket', icon: '🛒', acts: ['grocery', 'tasting'], jobs: ['stocker'], note: 'The big supermarket on the lower level: take your time with the cart. After 8 pm, deli food and bread are marked down.' },
  garage: { name: 'Auto Shop', icon: '🔧', acts: ['tyre', 'watchfix'], jobs: ['mechanic'], note: 'Tire patches, oil changes, body work and paint. The mechanic\'s calluses are harder than his wrench.' },
  /* 自由村里一栋楼一家公司（名字都是编的），各招各的人；路边立着一面招聘墙，把整个园区在招的岗位列在一起 */
  yunfan: { name: 'Cloudsail Drones', icon: '🛸', jobs: ['pilot', 'hardware', 'qa'], note: 'The lot downstairs is the test field; drones buzz overhead every day.' },
  cloudhub: { name: 'GTA Cloud Data Centre', icon: '☁️', jobs: ['ops', 'dev', 'intern'], note: 'The server room is 18 degrees all year. The machines never clock out, and neither does whoever is on shift.' },
  bitchip: { name: 'BitChip', icon: '🔲', jobs: ['chip', 'hardware', 'qa'], note: 'A chip takes a year or two from drawing to mass production. The day it goes out to the fab, nobody in the company sleeps.' },
  kunpeng: { name: 'Carpet Factory Lofts', icon: '🧑‍💻', jobs: ['dev', 'qa', 'pm', 'designer'], note: 'Dozens of software companies in one building. All you hear in the elevator is "requirements", "timeline" and "launch".' },
  spark: { name: 'Spark Incubator', icon: '🚀', jobs: ['intern', 'ecom', 'cs', 'designer'], note: 'Three to five people in a room, and that\'s a company. Some move into a tower next year; some fold next month.' },
  zhigu: { name: 'Liberty AI Hub', icon: '🧠', jobs: ['algo', 'senior', 'pm'], note: 'Where the algorithm companies cluster. The café lineup downstairs is longer than the GO train at rush hour.' },
  techjobs: { name: 'Liberty Village Job Wall', icon: '📋', special: 'board', jobs: ['intern', 'qa', 'ops', 'dev', 'designer', 'pm', 'pilot', 'hardware', 'chip', 'algo', 'senior'] },
  bigtech: { name: 'Big Tech · Offices', icon: '💻', jobs: ['intern', 'dev', 'pm', 'designer', 'senior'], note: 'Colour-coded badges, elevator lineups in the morning, lights still on at 10 pm. Once you\'re hired, this is where you come to work.' },
  ecomhub: { name: 'E-Commerce Fulfilment Hub', icon: '🌐', jobs: ['ecom', 'streamer', 'cs'], note: 'Packing and shipping by day, watching overseas orders at midnight. The room next door with the ring light always on is the livestream studio.' },
  dronelab: { name: 'Drone Lab', icon: '🛸', jobs: ['pilot', 'hardware', 'intern'], note: 'Prototypes fly in the test cage over and over. When one crashes, they write down what went wrong.' },
  fishmkt: { name: 'Fish Market', icon: '🐟', acts: ['buyfish', 'dried'], note: 'Lake fish on ice and lobsters in the tank. Pick yours and carry it to the kitchen next door; you only pay a cooking fee.' },
  portview: { name: 'Ship Channel Lookout', icon: '🚢', acts: ['watchport', 'seawalk'], note: 'Silos, the ship channel and the lift bridge. When a lake freighter comes in, the bridge goes up and everybody stops to watch.' },
  hatshop: { name: 'Village Hat Shop', icon: '👒', acts: ['makehat'], note: 'Unionville straw hats: a woven brim with a ribbon band, the kind people wore to the fall fair. Made by hand right here.' },
  hakkahouse: { name: 'Unionville Heritage House', icon: '🏡', acts: ['t_hakka', 'weiwu'], note: 'A farmhouse generations old, now a museum with a tea room; the hearth, the parlour and the barn are all still here.' },
  trip_oct: { name: 'Bluffer\'s Park', icon: '🏞️', acts: ['t_teavalley'], note: 'At the foot of the Scarborough Bluffs. Set aside a whole day.' },
  trip_xiaomeisha: { name: 'Ripley\'s Aquarium', icon: '🐬', acts: ['t_aquarium'], note: 'Where a lot of Toronto kids see their first shark.' },
  trip_mangrove: { name: 'Ferry Docks', icon: '🦩', acts: ['t_birds'], note: 'Lots of waterfowl in winter. Don\'t feed them, don\'t scare them.' },
  yamen: { name: 'Stone Distillery · Heritage Museum', icon: '🏛️', acts: ['t_nantou', 'yamen'], note: 'The company that built these brick buildings ran its business from this very lane.' },
  trip_szu: { name: 'University of Toronto', icon: '🎓', special: 'school', acts: ['t_szu', 'study', 'volunteer'], note: 'Founded in 1827 as King\'s College. Insulin was discovered here, and plenty of Toronto\'s big names are graduates.' },
  trip_expo: { name: 'International Centre', icon: '🏟️', acts: ['t_expo'], note: 'In Mississauga, right by the airport. One long concourse links a row of halls, so wear good walking shoes.' },
  trip_bijia: { name: 'Sunnybrook Park', icon: '⛰️', acts: ['t_bijia'], note: 'Ridges and ravines in the middle of the city. Not high; you can hike it after work.' },
  trip_jiaochang: { name: 'Frenchman\'s Bay', icon: '🏖️', acts: ['t_jiaochang'], note: 'A lakeside B&B town next to Pickering Village. It\'s far; a trip takes most of a day.' },
  trip_wheel: { name: 'CNE Ferris Wheel', icon: '🎡', acts: ['t_wheel'], note: 'At Exhibition Place. Best when it\'s lit up at night.' },
  trip_pingan: { name: 'First Canadian Place', icon: '🏙️', acts: ['t_deck'], note: 'Toronto\'s tallest office tower, 72 storeys. The lookout is at the top.' },
  trip_guomao: { name: 'Harbour Castle Hotel', icon: '🏢', acts: ['t_revolve'], note: 'A waterfront hotel since the seventies, with a revolving restaurant on top.' },
  trip_library: { name: 'Reference Library', icon: '📚', acts: ['t_library'], note: 'North of City Hall. Free admission.' },
  trip_uptown: { name: 'Yonge-Eglinton Centre', icon: '🛍️', acts: ['t_uptown'], note: 'The big midtown mall at Yonge and Eglinton.' },
  /* 2026-11-28 (owner: "North York should be a mall"): the scene North York opens into (placeInside.ts DISTRICT_SCENE). Not a door on the street: the job centre and the plant are still the two doors */
  nycentre: { name: 'North York Centre · Mall', icon: '🛍️', acts: ['t_uptown'], note: 'The mall over the station on Yonge Street: an atrium, escalators, a food court.' },
  trip_pingshan: { name: 'Oshawa GM Plant', icon: '🚗', acts: ['t_factory'], note: 'Way out east, more than an hour away. It\'s the automaker\'s plant and showroom; you get in with a booked tour.' },
  dutyfree: { name: 'Import Shop', icon: '🛍️', acts: ['t_zhongying'], note: 'Snacks from home, medicated oils and skincare, shelves packed to the ceiling.' },
  /* 2026-11-27, the sixty places: the museum and the library landmarks are retired, and their acts (u_exhibit, u_concert) went with them (spots.ts SPOT_ACTS only keeps the acts of kept landmarks).
     These two cards stay with their rooms, which nobody can reach, but no longer list an act that does not exist */
  museum2: { name: 'Royal Ontario Museum · Gallery 2', icon: '🏛️', note: 'A rebuilt fishing-village cabin and old street corner: a small fishing boat, a general store, a pay phone.' },
  concert: { name: 'Concert Hall', icon: '🎻', note: 'Shares a wave-shaped glass wall with the library. Shows in the evening; buy a ticket to get in.' },
  sp_luohuport: { name: 'Union Station · Great Hall', icon: '🚉', note: 'The old train hall at Union Station. Rows of benches, and the announcer calls out the trains again and again.' },
  zymuseum: { name: 'Chinatown History Museum', icon: '🏛️', acts: ['zyhistory', 'bell'], note: 'A community museum in the brick building at the corner: old photographs, shop signs and family stories from a hundred years of Chinatown.' },
  eat: { name: 'Family Restaurant', icon: '🍽️', foods: 'eat' },
  store: { name: 'Circle K', icon: '🏪', foods: 'store', acts: ['freefood'], note: 'The community fridge by the door keeps boxed meals and water for street cleaners, couriers and anyone short on cash.' },
  jobs: { name: 'Job Board', icon: '📋', special: 'board', jobs: ['daily', 'flyer', 'waiter', 'guard', 'security', 'sort', 'line', 'rider', 'courier', 'driver'] },
  home: { name: 'My Place', icon: '🏠', special: 'home' },
  shop: { name: 'Used furniture shop', icon: '🛋️', special: 'shop' },
  market: { name: 'Pacific Mall · Atrium', icon: '💻', jobs: ['pc', 'cs', 'hardware', 'boss'], note: 'Pacific Mall, the biggest Asian mall around. Tiny booths, with the workshop right behind the counter.' },
  tea: { name: 'Chatime', icon: '🧋', foods: 'tea', jobs: ['tea'] },
  metro: { name: 'GO Station', icon: '🚆', special: 'metro' },
  /* 皮克灵街口那栋“接驳大巴 · 法国人湾”（2026-11-27）：原来挂的是地铁站，卡上列的是全城的地铁线。车往哪开只写游戏里本来就有的（这一片的线路写着“8 号线转接驳大巴”，罗格也写着坐接驳大巴），不写班次和票价 */
  shuttle: { name: 'Shuttle Bus Stop', icon: '🚌', acts: ['busboard', 'buswait'], note: 'The shuttle bus between the old village and Pickering GO Station stops here; buses out to Rouge Beach and Frenchman\'s Bay leave from here too. The lake buses have lineups on weekends.' },
  bank: { name: 'Bay Street Bank', icon: '🏦', special: 'bank' },
  office: { name: 'Liberty St Tech Offices', icon: '🏢', jobs: ['cs', 'agent', 'intern', 'pilot', 'designer', 'dev', 'pm', 'senior'], note: 'A long lineup at the café downstairs, and everyone in the elevator is talking requirements.' },
  library: { name: 'Reference Library', icon: '📚', acts: ['study', 'read', 'volunteer'], note: 'North of City Hall. Free admission. Come early for a window seat.' },
  gym: { name: 'GoodLife Fitness', icon: '🏋️', acts: ['gym'] },
  park: { name: 'Park', icon: '🌳', acts: ['walk', 'jog'] },
  seaside: { name: 'Lake Lookout', icon: '🌊', acts: ['jog', 'bike', 'sunset'], note: 'The trail follows the lakeshore from one end of the city to the other. On a clear day you can see across the lake to the US side.' },
  fishing: { name: 'Harbourfront Fishing Deck', icon: '🎣', acts: ['sunset'], note: 'A wooden deck off the Harbourfront boardwalk where fishing is allowed. One rod each, take your garbage with you, and keep your line clear of the tour boats. Tap an empty spot on the pier to start fishing.' },
  lianhua: { name: 'Queen\'s Park', icon: '⛰️', acts: ['climb', 'dating', 'walk', 'volunteer'], note: 'The Ontario Legislature sits at the top of the lawn, and the newcomers\' meetup gathers by the south gate.' },
  finance: { name: 'Financial Centre', icon: '🏙️', jobs: ['sales', 'ecom', 'teacher', 'analyst'], note: 'People in suits all walk fast.' },
  ktv: { name: 'Karaoke Rooms', icon: '🎤', acts: ['ktv', 'openmic'], note: 'Private rooms by the hour, and an open mic out front. Can\'t sing? No problem, just belt it out.' },
  netbar: { name: 'Gaming Lounge', icon: '🖥️', acts: ['netbar'] },
  mahjong: { name: 'Snakes & Lattes · Board Games', icon: '🎲', acts: ['mahjong'] },
  clothes: { name: 'Vintage & Thrift', icon: '👕', look: 'clothes', note: 'Racks of vintage denim and second-hand winter coats. Nobody haggles here, but there\'s always a sale rack.' },
  hair: { name: 'Hair Salon', icon: '💈', acts: ['haircut'], look: 'hair' },
  snack: { name: 'Market Food Hall', icon: '🥪', foods: 'snack', acts: ['temple', 'yumcha'], note: 'Order at the counter and eat standing up: peameal bacon on a bun, chowder, fish out of the fryer, a butter tart for after.' },
  port: { name: 'Union Station', icon: '🛂', special: 'port', acts: ['hk'], note: 'The cross-border bus to Buffalo leaves from here. Get your US visa first (in the game you get it at City Hall, Downtown; in real life, through the US consulate).' },
  chaa: { name: 'All-Day Diner', icon: '🥞', foods: 'hk', note: 'Vinyl booths, bottomless coffee, and a server who calls everyone "hon".' },
  hksnack: { name: 'Wings & Snacks', icon: '🍗', foods: 'hksnack' },
  yumcha: { name: 'Dim Sum House', icon: '🥟', foods: 'yumcha', acts: ['yumcha'], note: 'A few blocks from City Hall, where the city\'s first Chinatown used to be. Take a number and wait on weekends; the carts come around with har gow, siu mai and egg tarts.' },
  phones: { name: 'Used Phone Booth', icon: '📱', acts: ['flip', 'film'], note: 'A counter barely wider than your arms, hundreds of phones a day. Prices change daily.' },
  maker: { name: 'Maker Space', icon: '🛠️', acts: ['solder', 'proto'], note: 'Hardware people say: a week here gets done what takes a month anywhere else.' },
  jog: { name: 'Waterfront Run Club', icon: '🏃', acts: ['nightrun'], note: 'Bag check, water refills, pace boards. Busiest at 8 pm.' },
  lightshow: { name: 'Skyline Lookout', icon: '🌃', acts: ['lightshow'], note: 'The best spot to see the skyline and the CN Tower.' },
  cruise: { name: 'Harbour Cruises', icon: '🚢', acts: ['cruise'], note: 'Lake cruises and boat tours leave from the dock in Port Credit harbour.' },
  surf: { name: 'Paddleboard Club', icon: '🏄', acts: ['surf'], note: 'The waves at Woodbine Beach are small, good for beginners.' },
  themepark: { name: 'Casa Loma · Great Hall', icon: '🏰', acts: ['park', 'coaster'], note: 'The castle on the hill was built in the 1910s by Sir Henry Pellatt; you can see its towers from down the street. The gardens light up at night.' },
  gallery: { name: 'Stables Gallery', icon: '🎨', acts: ['expo'], note: 'The castle\'s old stables and carriage house, now a gallery.' },
  cafe: { name: 'Café', icon: '☕', foods: 'cafe', jobs: ['barista'], note: 'There\'s an independent café on nearly every block downtown, and each one is somebody\'s office.' },
  checkin: { name: 'Departures', icon: '🛫', acts: ['flyhome', 'planes'], jobs: ['ground', 'cabin'], note: 'Around Christmas, this place is packed even at 4 am.' },
  arrivals: { name: 'Arrivals Hall', icon: '🛬', note: 'Some get picked up; some drag their own suitcase to the train.' },
  security: { name: 'Security', icon: '🛂', note: 'People seeing you off can only come this far.' },
  gate: { name: 'Gate', icon: '🛫', acts: ['planes'], note: 'The tarmac is right outside the floor-to-ceiling windows.' },
  airfood: { name: 'Food Court', icon: '🍔', foods: 'air', note: 'Airport prices. You know.' },
  fort: { name: 'Pickering Museum Village', icon: '🏡', acts: ['fortwalk'], note: 'A pioneer village: the houses, the mill and the schoolhouse are all still standing.' },
  seafood: { name: 'Fish & Chips · Seafood', icon: '🐟', foods: 'seafood', note: 'Lake perch, pickerel and lobster, cooked to order. Ask what came in this morning.' },
  inn: { name: 'Village Inn B&B', icon: '🛏️', acts: ['inn'], note: 'A bed and breakfast in a Victorian brick house on the old main street. Breakfast is at the big kitchen table.' },
  harbor: { name: 'Niagara Falls Shuttle', icon: '🚌', acts: ['harbor'], note: 'The outlet mall\'s shuttle stop: one bus goes up the road to Niagara Falls, the other into downtown Buffalo.' },
  hkshop: { name: 'Drugstore · Souvenirs', icon: '🎁', acts: ['souvenir'], note: 'For yourself or for friends; just bring back a reasonable amount.' },
  hkport: { name: 'Return to Toronto', icon: '🛂', special: 'hkport', note: 'The cross-border bus stops here, in front of the outlet mall. Once you\'re through the border you\'re at Union Station again.' },
  nightmarket: { name: 'Farmers\' Market', icon: '🧺', acts: ['stall'], foods: 'snack', note: 'Every Saturday since 1803: farmers drive in before dawn with apples, cheese, honey and bread. Be there by seven for the good stuff.' },
  clinic: { name: 'Sunnybrook Hospital · Walk-in Clinic', icon: '🏥', acts: ['clinic'], jobs: ['nurse'] }, /* 全城就这一处看病的地方：多伦多综合医院（地图上的那栋楼） */
  ebike: { name: 'E-Bike Shop', icon: '🛵', special: 'ebike' },
  cars: { name: 'Auto Mall', icon: '🚗', special: 'cars', note: 'More EVs on Toronto streets every year. Insurance isn\'t cheap here, so run the numbers before you buy.' },
  pet: { name: 'Pet Shop', icon: '🐾', special: 'pet', note: 'Adopt, don\'t shop. A pet is a responsibility: feed it every day and play with it often.' },
  school: { name: 'Adult Learning Centre · Night School', icon: '🎓', special: 'school', acts: ['c_yue', 'c_code', 'c_cook', 'c_biz', 'read'], note: 'Work by day, class by night. English classes, college credits, certificate courses: the popular ones fill up fast.' },
  civic: { name: 'City Hall · Service Counter', icon: '🏛️', special: 'civic', note: 'In the game, immigration paperwork, permits and the housing waitlist are all handled at this counter. Bring photo ID.' },
  sanhe: { name: 'North York Job Centre', icon: '🧾', acts: ['temp', 'freefood'], jobs: ['daily', 'flyer', 'waiter', 'guard', 'security', 'sort', 'line', 'rider', 'courier', 'driver'], note: 'Temp agencies, a job board and a free resumé clinic. General labour gets handed out early, so be there before six.' },
  noodle: { name: 'Budget Noodles', icon: '🍜', foods: 'cheap', note: 'Five bucks a bowl. It gets you through the week before payday.' },
  factory: { name: 'Packaging Plant', icon: '🏭', jobs: ['line', 'sort', 'guard'], note: 'Minimum wage base; it\'s all overtime. Read the contract before you sign, and know that a temp agency can\'t charge you a fee for a job.' },
  station: { name: 'Finch Station', icon: '🚄', acts: ['ticket', 'sendhome'], note: 'The north end of Lakeshore West, with buses fanning out to York Region. Before the holidays, this place is all people dragging suitcases.' },
  bbq: { name: 'Boardwalk Grill', icon: '🍟', foods: 'bbq', note: 'Fish and chips, sausages off the grill, lemonade. Watch out for the seagulls.' },
  bath: { name: 'Bathing Station', icon: '🚿', acts: ['rinse'], note: 'Change rooms and outdoor showers at the Woodbine Bathing Station, right behind the boardwalk.' },
  beach: { name: 'Beach', icon: '🏖️', acts: ['swim', 'sunbath'], note: 'Woodbine Beach is free. On long weekends it\'s packed, and the roads in will be jammed.' },
  bar: { name: 'The Donegal Arms', icon: '🍺', acts: ['drink', 'request', 'tipband'], note: 'An Irish pub on Lakeshore Road East. Pull up a stool under the brass lamps or catch the band in the corner.' },
  trade: { name: 'Trade Tower', icon: '🌐', jobs: ['cs', 'ecom', 'sales', 'streamer'], note: 'Port Credit has been a trading port since the early days.' },
};
Object.assign(FOODS, {
  shaola: { name: 'Peameal Bacon Sandwich', price: 22, hunger: 50, energy: 4, fun: 6, at: 'snack' },
  baozai: { name: 'Poutine (large)', price: 24, hunger: 52, energy: 4, fun: 6, at: 'snack' },
  zhou: { name: 'Clam Chowder in a Bread Bowl', price: 30, hunger: 44, energy: 6, fun: 8, at: 'snack' },
  tangshui: { name: 'Butter Tart', price: 12, hunger: 12, energy: 2, fun: 14, at: 'snack' },
  shenghao: { name: 'Oysters on the Half Shell (dozen)', price: 48, hunger: 22, energy: 3, fun: 16, at: 'snack' },
  luosifen: { name: 'Street-Meat Sausage on a Bun', price: 15, hunger: 40, energy: 2, fun: 8, at: 'snack' },
  milktea: { name: 'Taro Bubble Tea', price: 18, hunger: 8, energy: 4, fun: 16, at: 'tea' },
  lemontea: { name: 'Hand-pounded lemon tea', price: 12, hunger: 4, energy: 3, fun: 10, at: 'tea' },
  boluoyau: { name: 'Pancakes (short stack)', price: 20, hunger: 22, energy: 2, fun: 10, at: 'hk' },
  naicha: { name: 'Bottomless Diner Coffee', price: 18, hunger: 4, energy: 6, fun: 10, at: 'hk' },
  siungo: { name: 'Buffalo Wings (20) with Blue Cheese', price: 55, hunger: 55, energy: 4, fun: 14, at: 'hk' },
  chezai: { name: 'Beef on Weck', price: 38, hunger: 45, energy: 3, fun: 8, at: 'hk' },
  eggwaffle: { name: 'Sponge Candy (box)', price: 22, hunger: 18, energy: 2, fun: 14, at: 'hksnack' },
  yudan: { name: 'Chili Cheese Fries', price: 15, hunger: 14, energy: 1, fun: 10, at: 'hksnack' },
  xiajiao: { name: 'Har Gow (shrimp dumplings)', price: 28, hunger: 22, energy: 2, fun: 14, at: 'yumcha' },
  fengzhao: { name: 'Black Bean Chicken Feet', price: 22, hunger: 16, energy: 2, fun: 12, at: 'yumcha' },
  chashaobao: { name: 'BBQ Pork Bun', price: 18, hunger: 28, energy: 3, fun: 8, at: 'yumcha' },
  bulachang: { name: 'Rice Noodle Rolls', price: 20, hunger: 26, energy: 2, fun: 9, at: 'yumcha' },
  puer: { name: 'Jasmine Tea (pot)', price: 12, hunger: 2, energy: 8, fun: 6, at: 'yumcha' },
  airnoodle: { name: 'Airport Club Sandwich', price: 68, hunger: 50, energy: 3, fun: -2, at: 'air' },
  airburger: { name: 'Burger Combo', price: 52, hunger: 44, energy: 3, fun: 6, at: 'air' },
  latte: { name: 'Latte', price: 28, hunger: 3, energy: 16, fun: 8, at: 'cafe' },
  cake: { name: 'Nanaimo Bar', price: 32, hunger: 16, energy: 4, fun: 14, at: 'cafe' },
  shiban: { name: 'Whole Lobster Dinner', price: 98, hunger: 60, energy: 5, fun: 22, at: 'seafood' },
  laoniaoxia: { name: 'Fried Lake Perch Basket', price: 68, hunger: 40, energy: 4, fun: 18, at: 'seafood' },
  haidan: { name: 'Pickerel and Chips', price: 48, hunger: 55, energy: 4, fun: 14, at: 'seafood' },
  guabi: { name: 'Plain Noodle Soup', price: 5, hunger: 20, energy: 1, fun: -2, at: 'cheap' },
  guabi2: { name: 'Noodle Soup with Egg', price: 7, hunger: 28, energy: 2, fun: 0, at: 'cheap' },
  kaochuan: { name: 'Fish and Chips', price: 35, hunger: 40, energy: 3, fun: 18, at: 'bbq' },
  kaohao: { name: 'Grilled Sausage and Corn', price: 30, hunger: 24, energy: 3, fun: 18, at: 'bbq' },
  yezi: { name: 'Fresh-Squeezed Lemonade', price: 15, hunger: 6, energy: 4, fun: 12, at: 'bbq' },
} satisfies Record<string, FoodDef>);

/** 街坊随口说的话（点一下街上的路人） */
// 地标场景（spots.ts）的场所：主场所里能做的事按地标自己的清单来；另外两个口岸各有自己的名字
for (const s of SPOT_LIST) { const id = spotPlace(s); PLACE_DEFS[id] = { ...(PLACE_DEFS[id] || { name: s.name, icon: s.icon, note: s.blurb }), acts: s.acts }; }
/* 这些地方自己也招人（2026-11-28）：到了那儿，卡上能看到在招什么工，入职以后上班就来这儿（workplaces.ts） */
const HIRING: Record<string, string[]> = { gym: ['coach'], netbar: ['netadmin'], bank: ['teller'], sp_hotel: ['receptionist', 'waiter'], sp_shopmall: ['shopguide', 'tea', 'guard'], trip_pingshan: ['carline'], sp_pinghu: ['forklift', 'sort', 'courier'], sp_wetmarket: ['stallhand'], sp_spa: ['scrubber'] };
for (const [id, jobs] of Object.entries(HIRING)) if (PLACE_DEFS[id]) PLACE_DEFS[id] = { ...PLACE_DEFS[id], jobs: [...new Set([...(PLACE_DEFS[id].jobs || []), ...jobs])] };
PLACE_DEFS.port_ft = { name: 'Billy Bishop Airport', icon: '🛂', special: 'port', acts: ['hk'], note: 'Past the border building and across a bridge, and you\'re in Buffalo. Get your US visa first (in the game, at City Hall, Downtown).' };
PLACE_DEFS.port_szb = { name: 'Lake Ontario Border Crossing', icon: '🛂', special: 'port', acts: ['hk'], note: 'The border crossing at the foot of the bridge: the Canadian and US checks are done in the same building, then you ride over the bridge. Get your US visa first.' };

export const NPC_LINES: Record<DistrictId, string[]> = {
  ...forSpots((s) => s.lines),
  longhua: ['Any general labour going today?', 'The agency sends the van at six. Miss it and you\'re out a day.', 'Five bucks left. Bowl of noodles first.', 'That agency holds back your pay. Don\'t go.', 'A $300 bonus after three months? You believe that?', 'A basement room off Sheppard is half the price of a condo downtown.', 'Lakeshore West at rush hour: you let three trains go before you get on.', 'Got your flight home for the holidays?', 'I\'m done with nights. Got my forklift ticket, moving to days.', 'Out of Finch Station, turn left, it\'s right there.', 'A temp agency can\'t charge you a fee for a job. If they ask, walk away.', 'Korean BBQ after shift? There\'s an all-you-can-eat on Yonge.', 'Today they\'re hiring for night shift. You in?', 'Skating at Mel Lastman Square is free. Bring your own skates.'],
  meisha: ['Buddy, rent a swim ring? Ten bucks.', 'On holidays there are more people than sand here.', 'The road back will be jammed for sure. Leave early.', 'Too much lakeside BBQ will catch up with you.', 'That old lifeguard station over there has a long lineup for photos.', 'The water\'s a bit cold. You\'re fine once you\'re in.', 'Bluffer\'s Park is down under the cliffs. Go see it when you have time.', 'Put on sunscreen, or tonight it\'ll hurt too much to sleep.', 'It\'s less crowded down at the far end.', 'After a swim, go for seafood. It\'s cheaper over in Scarborough.', 'On stormy days the waves are big and the lifeguards won\'t let you in.', 'Parking? You\'re late. It\'s been full for hours.'],
  shekou: ['Diversity Our Strength: once you\'re here, you\'re a neighbour.', 'The old freighter was sunk right there to make the breakwater.', 'The lighthouse is lit up at night.', 'Lots of the patios in Port Credit have been here for decades.', 'The first harbour here was built right around this spot.', 'Salmon run up the Credit River in the fall. People line the bridge to watch.', 'The pub patio is full every weekend.', 'The GO train gets you downtown in twenty-five minutes.', 'Around here everybody knows everybody.', 'The boat tours leave from the marina.', 'Port Credit\'s side streets hide a lot of ice-cream shops.', 'Walk out to the end of the pier. Best sunset in Mississauga.'],
  oct: ['Casa Loma lights up its gardens at night, 7:30.', 'The line for castle tickets goes down the drive on weekends.', 'The Castle Café has a wait on weekends.', 'Everyone with kids heads this way.', 'The castle towers look like something out of Europe in photos.', 'Houses around Casa Loma? Crazy expensive.', 'Up the Baldwin Steps from Dupont station. Count them if you like.', 'A coffee up here costs as much as lunch in Parkdale.', 'They shoot movies in the castle all the time.', 'The Spadina Museum next door is a house from the 1860s. Hardly anyone goes in.', 'Trees on both sides of the road here. Cool in summer.', 'From the top of the steps you can see the CN Tower.'],
  airport: ['Where are you off to? Heading home?', 'My bag\'s overweight. Take some of it for me.', 'Flight\'s delayed again. De-icing, they say.', 'First time in Toronto? Take the UP Express into the city.', 'Christmas flights: even a month ahead you can\'t get a seat.', 'Pickups are on the arrivals level. Don\'t go to the wrong one.', 'Twenty bucks for a sandwich at the airport. Unbelievable.', 'Take the UP Express to Union. Twenty-five minutes.', 'Just landed. Where do I get a SIN and a bank account?', 'The taxi lineup at arrivals takes forever.', 'This terminal is so big you need a map.', 'Welcome to Canada. Did you bring a real winter coat?'],
  dapeng: ['Looking for a B&B? Lake view.', 'The fish is fresh. Check the price before you order.', 'People still work the forge in the museum village.', 'On weekends the 401 out here means an hour of traffic.', 'Sunrise at Frenchman\'s Bay is worth getting up for.', 'This is what the towns around here looked like before the city grew.', 'The lake\'s calm today. Good day to walk the shore.', 'The GO train gets you to Union in about forty minutes.', 'Two hundred years ago, this was all pioneer farms.', 'B&Bs at Frenchman\'s Bay: book ahead on weekends.', 'Pickerel and chips. You have to try it while you\'re here.', 'Head east along the Waterfront Trail. It\'s best by bike.'],
  dafen: ['How much for this little landscape of the Bluffs?', 'Prints are forty. Originals are priced separately.', 'That arch came off a bank on Bay Street. They saved it from the wrecking ball.', 'This commission ships to Vancouver tomorrow.', 'Want to paint one yourself? There\'s a teacher.', 'Framing\'s next door, done while you wait.', 'This used to be just a quiet estate on the Scarborough shore.', 'Twenty years of painting this lake. It\'s never the same colour twice.', 'The gallery\'s at the entrance. It\'s free.', 'Lots of people bring their kids to sketch on weekends.', 'Half the wedding photos in Scarborough are taken in front of those columns.', 'Follow the path to the edge and you can see the Bluffs drop to the lake.'],
  nantou: ['These buildings are from the 1800s, older than most of the city around them.', 'This used to be a whisky distillery, one of the biggest in the world.', 'The cobblestones are original, and so are the bricks. Mind your heels.', 'The chocolate shop has been here for years; next door is a brand-new café.', 'Weekends are full of people taking photos. Us locals just go about our day.', 'The Christmas market here is packed shoulder to shoulder.', 'Everyone takes a picture with the big heart sculpture.', 'There\'s an exhibit in the old office. It\'s free.', 'The lanes were restored, but the bones of the old buildings weren\'t touched.', 'The string lights come on at dusk. Gorgeous.', 'Try the brewery before you go. They brew it right there.', 'The whisky stopped flowing here in 1990. The galleries moved in after that.'],
  zhongying: ['This corner is Spadina and Dundas, the heart of Chinatown.', 'Those shops don\'t always post prices. Ask first.', 'People used to come here from all over for groceries and gold chains.', 'Count the languages on the signs along this block. Go on.', 'Weekends are packed. Come on a weekday morning if you can.', 'Miss, skincare, medicated oil, cookies. Have a look.', 'That old shop has been on this corner longer than I\'ve been alive.', 'In my grandpa\'s day, the family lived upstairs and ran the shop downstairs.', 'The museum\'s at the corner. Go in and add a card to the memory wall.', 'Don\'t buy more than you can carry. Know when to stop.', 'Chinatown used to be over by City Hall, before it moved here.', 'Weekends are crowded. On weekdays it\'s just us locals again.'],
  gankeng: ['Welcome to Unionville. First time on Main Street?', 'These straw hats are made right here, by hand.', 'Have your tea while it\'s hot. The scones just came out.', 'The ice-cream parlour lineup goes down the block in July.', 'These houses are well over a hundred years old. My great-grandfather built ours.', 'Busy on weekends, quiet on weekdays. Good for zoning out.', 'That old building by the creek used to be the village mill.', 'Walk around Toogood Pond. The swans are back.', 'Take the GO train, then it\'s a ten-minute walk from the station.', 'This was a farm village once. Now Markham has grown up all around it.', 'They filmed a TV show on this street. People still come to take photos.', 'The pub patio is open. Try the local cider, but go easy.'],
  shuibei: ['What\'s gold at today? It\'s on the big screen at the door.', 'The price per gram is one thing, the making charge is another. They\'re charged separately.', '22 karat or 24 karat. Which do you want?', 'Buying for a wedding, or for yourself?', 'Try the chaat next door. Careful, it\'s spicy.', 'Wedding season. Every sari shop on Gerrard is booked for fittings.', 'On the scale: 32.8 grams. I\'ll round it down.', 'This used to be a quiet strip. Now people drive in from Brampton and Mississauga to shop here.', 'For buyback, that\'s today\'s price. Tomorrow, who knows.', 'Buy your wedding gold here and you\'ll save the price of an e-bike.', 'Fresh jalebi, still warm. Take a box home.', 'Steady hands. That tray is half a year of someone\'s wages.'],
  yantian: ['Fish and chips? Come in, have a seat.', 'Today\'s pickerel is fresh, in this morning.', 'Buy at the market and bring it over; $15 a dish to cook.', 'Ask the price before you order. That\'s the rule on this street.', 'The lift bridge goes up when a ship comes through. Traffic just waits.', 'My husband drives a truck. Hauls road salt out of the port all winter.', 'There\'s a wait on weekends. Weekdays are easier.', 'That laker\'s bound for Thunder Bay. Up through the canal and across the lakes.', 'Cherry Beach is at the end of the road. Bring a sweater; the wind is cold.', 'This used to be all docks and warehouses. Now they shoot movies in the studios next door.', 'Can\'t finish? Pack it up. Don\'t waste it.', 'Smell smoked fish before you buy. It should smell of smoke, nothing else.'],
  hk: ['Welcome to Buffalo. How are ya?', 'This is the outlet mall. Wear comfortable shoes.', 'Got US cash? The exchange rate hurts.', 'At the diner, the coffee is bottomless.', 'Want to see the Falls? It\'s twenty minutes up the road.', 'Down from Toronto? Half the licence plates in the lot are Ontario.', 'Wings, hot, medium or mild? Blue cheese, never ranch.', 'It\'s snowing off the lake. Come in and wait it out.', 'Beef on weck: roast beef on a salty roll. Try it once.', 'Gas is cheaper on this side. Fill up before you head back.', 'Keep your receipts for the border.', 'Lake-effect snow\'s coming, we\'re closing up. Come early tomorrow.', 'Back to Toronto? Take the cross-border bus to Union Station.'],
  village: ['Hey, how\'s it going? Cold enough for you?', 'The hydro bill went up again. Not cheap, eh.', 'Momos with hot sauce. Can\'t go wrong.', 'I heard the building next door is being renovicted. Time to move again.', 'You\'re a Torontonian now. Take it slow.', 'Freezing rain again. The sidewalk\'s a skating rink.', 'Meet you at the roti shop on the corner tonight.', 'Wear a helmet on the e-bike, or you\'ll get a ticket.', 'First and last month is the rule. Don\'t let anyone talk you into a bigger deposit.', 'Got your SIN yet? You can\'t get paid properly without it.', 'I live in an old walk-up. The radiator clanks all night.', 'The 501 streetcar: three come at once, then nothing for twenty minutes.', 'Upstairs is leaking again. The landlord says he\'ll fix it in a couple of days.', 'The patties at the corner: go late and they\'re sold out.', 'I hear this block is getting a condo tower. Who knows if it\'s true.', 'A raccoon got into the green bin again. Bungee cord, I\'m telling you.', 'Missed a delivery? Take the notice to the post office.'],
  hqb: ['Boss, what\'s the best price?', 'A tiny booth, shop in front, workshop in back. Get it?', 'If it\'s way too cheap, watch out: it\'s refurbished.', 'So crowded today. Must be a long weekend.', 'Screen protector? Ten bucks, I put it on for you.', 'People drive in from all over the GTA for repairs and custom builds.', 'A booth upstairs is hiring a helper.', 'Payday, then dim sum.', 'The food court upstairs has the best curry fish balls.', 'Phone case? Every model, every colour.', 'Come on, boss, a little lower.', 'Cash price, or card? Card is plus tax.', 'No stock at the booth today. It comes in this afternoon.', 'One little booth feeds a whole family.', 'Parking lot\'s full. I circled for twenty minutes.', 'Bubble tea first, then shopping.', 'Take the GO train to Milliken, or the Steeles bus.'],
  tech: ['Stand-up in five. Did you finish your ticket?', 'The requirements changed again. The PM says it\'s "simple".', 'Off at ten, and there\'s a lineup for rides downstairs.', 'I heard the whole team next door got laid off. With severance.', 'Got to save a down payment before thirty-five.', 'Liberty Village: more startups per block than anywhere in the city.', 'Ship it first. We\'ll deal with problems later.', 'No overtime today. I\'m taking the dog to the park.', 'Live in North York, work in Liberty Village. An hour each way.', 'Another release tonight. Don\'t wait for me for dinner.', 'The requirements changed again. Third version now.', 'The King streetcar is packed. I\'m walking.', 'He got a job offer in the States. Twice the salary.', 'Still on a work permit. Fingers crossed for PR.'],
  cbd: ['Skating at Nathan Phillips Square tonight?', 'Take the PATH. You can walk from Union to City Hall without a coat.', 'On a clear day you can see across the lake from the top floors.', 'Diversity Our Strength: that\'s the city motto.', 'Close this deal and the commission covers half a year\'s rent.', 'Street-meat hot dog for lunch. Let\'s go.', 'Another tower going up. A new floor every few days.', 'In Toronto, the first thing people ask is what you do.', 'Book an appointment before you go to City Hall.', 'The night skyline from Queen\'s Park. Free.', 'The bank towers empty out at five on the dot on Fridays.', 'A lap around the park at lunch.', 'In the office towers here, you line up for the elevator.'],
  bay: ['That\'s the US side across the lake. You can see it on a clear day.', 'The CN Tower is gorgeous lit up at night.', 'Ride along the lake to Port Credit. Fifteen-odd kilometres.', 'The ferry to the Islands: weekend fun for a few bucks.', 'An ice cream after the run.', 'Sunsets here are first-rate.', 'The lake breeze blows the workday right off you.', 'That row of lights across the water is the Islands.', 'More people run at night than in the day.', 'What colour is the CN Tower tonight?', 'Slow down on the bike. This is a footpath.', 'You can see the ferries from here.'],
  dongmen: ['Peameal bacon on a bun! Best in the city!', 'Try a sample. Five-year-old cheddar.', 'The butter tarts at St. Lawrence: I\'ve been eating them since I was a kid.', 'Crossing to Buffalo? Union Station\'s straight ahead.', '"By-law\'s coming!" …Oh. Not by-law.', 'Excuse me, coming through, sorry.', 'The vendors set up before dawn. The best bread is gone by nine.', 'Saturday is the farmers\' market. Be here by seven for the good stuff.', 'Fresh pickerel, Ontario lamb, Montreal bagels. Have a look!', 'The market\'s lower level: eat your way down it.', 'This was the town\'s market square back when Toronto was called York.', 'The market is closed Mondays. Remember that.', 'See the flatiron building down the street? Everyone takes that photo.'],
};

// ── 新手任务：按顺序一个个做，带着新人把玩法走一遍 ──
export const STARTER: { id: string; name: string; hint: string; reward: number }[] = [
  { id: 'eat', name: 'Eat a full meal', hint: 'Visit McDonald\'s at St. Lawrence Market, or order delivery on your phone', reward: 30 },
  { id: 'shower', name: 'Go home and take a shower', hint: 'Go home, open Home actions, then tap "Shower"', reward: 30 },
  { id: 'job', name: 'Find a job', hint: '"Jobs" on your phone, or the North York Job Centre', reward: 60 },
  { id: 'work', name: 'Work a shift', hint: 'Tap the briefcase icon at the bottom, then "Go to work"', reward: 80 },
  { id: 'talk', name: 'Say hi to a neighbour', hint: 'Tap a passerby on the street', reward: 30 },
  { id: 'buy', name: 'Buy and place a piece of furniture', hint: 'At home, tap 🛍️ at the bottom to buy, then tap the floor at home to place it', reward: 80 },
  { id: 'metro', name: 'Take the GO train to Pacific Mall', hint: 'Open the city map and tap Pacific Mall, or use "GO Train" on your phone', reward: 50 },
  { id: 'post', name: 'Post an update', hint: '"Chirp" on your phone: the public "For you" tab or the "Friends" tab', reward: 50 },
  { id: 'friend', name: 'Meet someone new', hint: 'Tap someone\'s name on the street to add them; if nobody\'s online, chatting with a neighbour counts too', reward: 100 },
  { id: 'save', name: 'Deposit some money at the bank', hint: '"Bay Street Bank" on your phone', reward: 60 },
  // 进阶：带着把后面的玩法走一遍
  { id: 'perk', name: 'Pick a perk', hint: '"My Life" → Perks on your phone. Work and tasks earn XP; each level gives you points', reward: 60 },
  { id: 'nb', name: 'Have a chat with a neighbour', hint: 'In Parkdale, tap someone with a name over their head, like your landlord Mrs. Kowalski', reward: 60 },
  { id: 'plant', name: 'Grow a vegetable on the balcony', hint: 'At home tap "Garden", or "Balcony Garden" on your phone', reward: 50 },
  { id: 'slang', name: 'Learn a bit of Toronto slang', hint: 'Open "Toronto Slang" on your phone', reward: 40 },
  { id: 'taxi', name: 'Take an Uber', hint: 'Tap "How to get there" in "GO Train" on your phone and pick "Uber"', reward: 50 },
  { id: 'stamp', name: 'Collect another check-in stamp', hint: 'Visit a district you haven\'t been to, or go into a place you haven\'t entered before', reward: 60 },
  { id: 'style', name: 'Change how you work', hint: 'Tap the briefcase icon at the bottom and choose to slack off, work normally or grind', reward: 40 },
  { id: 'game', name: 'Play a round in Games', hint: '"Games" on your phone: any quick game or board game; playing the AI is fine', reward: 50 },
  { id: 'class', name: 'Take a class', hint: 'The Adult Learning Centre in the Financial District: night school or a hobby class', reward: 80 },
  { id: 'ins', name: 'Buy comprehensive insurance', hint: '"Bay Street Bank" → Insurance on your phone', reward: 80 },
];

// Old saves store a numeric step (including rewards waiting to be claimed).
// Keep those indices stable and use a separate order for new arrivals.
export type StarterProgress = { step: number; ready: boolean; path?: 'square' };
const SQUARE_STARTER = [
  { id: 'meetPlayer', name: 'Meet another player', hint: 'Tap a player with a green dot and trade messages, or have a friend join your plan.', reward: 100 },
  ...STARTER.filter(task => task.id !== 'friend'),
];
export function starterTask(progress: StarterProgress) {
  return (progress.path === 'square' ? SQUARE_STARTER : STARTER)[progress.step];
}

/** 称号：按经验升级 */
export const TITLES: [number, string][] = [[0, 'Fresh Newcomer'], [8, 'Parkdale Tenant'], [20, 'Worker'], [40, 'Old Hand'], [70, 'Hustler'], [110, 'Toronto Insider'], [160, 'Small Business Owner'], [230, 'True Torontonian'], [320, '6ix Big Shot']];
export const titleOf = (xp: number) => { let t = TITLES[0][1]; for (const [need, name] of TITLES) if (xp >= need) t = name; return t; };

/** 上班时老细随口考你的多伦多话。答对这班多拿 15% */
export const QUIZ: { q: string; a: string[]; ok: number }[] = [
  { q: 'A co-worker orders a "double-double". What is it?', a: ['Coffee with two creams and two sugars', 'A double espresso', 'Two doughnuts'], ok: 0 },
  { q: 'What is a "toque"?', a: ['A knitted winter hat', 'A hockey stick', 'A snow shovel'], ok: 0 },
  { q: 'A "loonie" and a "toonie" are?', a: ['The $1 and $2 coins', 'Two cartoon characters', 'Two streetcar routes'], ok: 0 },
  { q: 'Someone says they live in "the 6ix". They mean?', a: ['Toronto', 'The sixth floor', 'A six-person house share'], ok: 0 },
  { q: 'The landlord asks for "first and last". What is that?', a: ['The first and last month\'s rent, paid up front', 'Your first and last name', 'The first and last day you\'ll be home'], ok: 0 },
  { q: 'At Pacific Mall, what do people mean by a "booth"?', a: ['A tiny shop a couple of metres wide', 'A phone booth', 'A restaurant table'], ok: 0 },
  { q: 'The "hydro bill" is for?', a: ['Electricity', 'Water', 'Internet'], ok: 0 },
  { q: 'A coworker says "I live in the 905." Where is that, roughly?', a: ['The suburbs around Toronto, like Mississauga, Markham, Vaughan', 'Buffalo', 'Apartment 905'], ok: 0 },
  { q: 'Why is an old "walk-up" called that?', a: ['No elevator: you walk up the stairs', 'The building looks like it\'s walking', 'You have to walk in backwards'], ok: 0 },
  { q: 'In Canada, the "washroom" is?', a: ['The toilet', 'The laundry room', 'A car wash'], ok: 0 },
  { q: 'What is "the PATH"?', a: ['The underground walkway network under downtown', 'A hiking trail in High Park', 'The express lane on the 401'], ok: 0 },
  { q: 'A "two-four" is?', a: ['A case of 24 beers', 'A two-for-four sale', 'A streetcar route'], ok: 0 },
  { q: 'An employer asks for "Canadian experience". They mean?', a: ['Work experience gained in Canada', 'Having gone camping', 'Knowing how to skate'], ok: 0 },
  { q: 'A coworker says the team next door was "let go". What really happened?', a: ['Laid off', 'Sent home early', 'Got promoted'], ok: 0 },
  { q: 'A "survival job" is?', a: ['A job you take to pay the bills while you look for work in your field', 'A lifeguard job', 'A job in the far north'], ok: 0 },
  { q: 'What does "freezing rain" do?', a: ['Coats everything in ice; sidewalks turn into rinks', 'Makes it warm and sunny', 'Brings a sandstorm'], ok: 0 },
  { q: 'Which street is shorthand for Toronto\'s banks and finance jobs?', a: ['Bay Street', 'Bloor Street', 'Queen Street'], ok: 0 },
  { q: 'What is "the Ex"?', a: ['The CNE, the big fair at the end of summer', 'The express bus', 'Your former landlord'], ok: 0 },
  { q: 'What is a "renoviction"?', a: ['Being evicted so the landlord can renovate and raise the rent', 'A free renovation', 'A home inspection'], ok: 0 },
  { q: 'G1, then G2, then G. What are you working toward?', a: ['A full Ontario driver\'s licence', 'Permanent residence', 'A college diploma'], ok: 0 },
  { q: '"Timmies" is?', a: ['Tim Hortons', 'A hockey team', 'A kind of toque'], ok: 0 },
  { q: '"May two-four" is?', a: ['The Victoria Day long weekend', 'A tax deadline', 'A highway'], ok: 0 },
];

// ── 身体：三种小毛病 ──
export type Sick = 'heat' | 'cold' | 'stomach';
export const SICK: Record<Sick, { name: string; icon: string; desc: string; cure: string }> = {
  heat: { name: 'Heartburn', icon: '🔥', desc: 'Too much poutine, wings and deep-fried everything: heartburn and a sour stomach. Your mood takes a hit.', cure: 'A can of ginger ale settles it, or visit the walk-in clinic' },
  cold: { name: 'Cold', icon: '🤧', desc: 'Caught in the slush or just run down. You only earn 80% pay at work.', cure: 'A good night\'s sleep has a 50% chance of curing it; or buy medicine at the convenience store or visit the walk-in clinic' },
  stomach: { name: 'Food Poisoning', icon: '🤢', desc: 'Ate something bad. You can\'t go to work.', cure: 'See a doctor at the walk-in clinic' },
};
/** 这些吃多了会上火 */
export const HEATY = ['shenghao', 'luosifen', 'chaofen', 'shaola', 'kaochuan', 'kaohao', 'laoniaoxia', 'zx_jipai', 'mw_chuan', 'ml_tang', 'ml_ban', 'fr_lychee' /* 一颗荔枝三把火 */];
/** “不卖隔夜”的肉菜店：一份菜（鲜肉 + 青菜）的原价 */
export const VEG_PRICE = 14;
/** 肉菜店现在打几折：1 = 原价，0 = 免费送，null = 还没开门（早上 7 点上货）。每晚 19:00 起九折，每过半小时再降一折，23:30 起没卖完的免费送 */
export function vegDeal(mins: number): number | null {
  const m = ((Math.floor(mins) % 1440) + 1440) % 1440; if (m < 7 * 60) return null;
  if (m < 19 * 60) return 1;
  return Math.max(0, 10 - (Math.floor((m - 19 * 60) / 30) + 1)) / 10;
}

// ── 生意：一次性投入，每天早上结算收入 ──
export interface BizDef { name: string; price: number; needBiz: number; min: number; max: number; desc: string }
export const BIZ: Record<string, BizDef> = {
  stall: { name: 'Licensed Market Stall', price: 800, needBiz: 0, min: 30, max: 60, desc: 'A vendor permit and a regular spot. No more fear of "by-law\'s coming". A little income every day.' },
  counter: { name: 'Pacific Mall Booth', price: 6000, needBiz: 2, min: 150, max: 260, desc: 'A booth a couple of metres wide, with a repair bench behind the counter.' },
  sublet: { name: 'Parkdale Rooming House', price: 15000, needBiz: 3, min: 350, max: 500, desc: 'Lease a whole house and rent out the rooms, licensed and above board.' },
  van: { name: 'Cargo Van', price: 12000, needBiz: 3, min: 250, max: 420, desc: 'Listed on a delivery app; the driver pays you a daily cut.' },
  teashop: { name: 'Bubble Tea Franchise', price: 30000, needBiz: 5, min: 700, max: 1100, desc: 'Bubble tea, right by the GO station entrance.' },
  minibus: { name: 'Airport Shuttle Van', price: 60000, needBiz: 6, min: 1300, max: 1900, desc: 'A shuttle between the hotels and Pearson, running morning to night.' },
};
/** 移民时按学历发的人才补贴（下标 = 学历） */
export const TALENT_BONUS = [0, 800, 2500];
/** 政府廉租房轮候：每到交租那天摇一次号，中的机会 */
export const GONGZU_ODDS = 0.22;
export const EBIKE_PRICE = MOTORCYCLES.commuter.price, PLATE_PRICE = 60;

// 这些表经常被“别人发来的名字”拿去查（好友家的地板、家具，群里约局的地点……）。
// 普通对象上查 "constructor"、"toString" 会查到原型上的函数，于是“没有这个东西”的判断失效，界面直接崩。
// 把它们的原型去掉，这类名字就和别的不认识的名字一样，查不到就是 undefined。
for (const t of [SKILLS, NEEDS, JOBS, FOODS, FURN, ROOM_ITEMS, HOMES, ROOMS, MISSIONS, EVENTS, PERKS, CROPS, STYLES, STATIONS, CO, TRAITS, DREAMS, CARS, ERRANDS, PARTY, VENUES, PLANS, PETS, WALLS, FLOORS, GIFTS, STARTS, DISTRICTS, ACTS, LOOK_SHOPS, PLACE_DEFS, NPC_LINES, SICK, BIZ]) if (t && typeof t === 'object' && !Array.isArray(t)) Object.setPrototypeOf(t, null);

/** 大地图上哪些地名可以“去一趟”（地名 → 上面 PLACE_DEFS 里的场所） */
export const TRIPS: Record<string, string> = Object.assign(Object.create(null), {
  'Scarborough Bluffs': 'trip_wutong', 'Caledon Hills': 'trip_yangtai', 'Riverdale Farm': 'trip_guangming', 'McMichael Gallery': 'trip_guanlan',
  'Edwards Gardens': 'trip_xianhu', 'Bluffer\'s Park': 'trip_oct', 'Ripley\'s Aquarium': 'trip_xiaomeisha', 'Ferry Docks': 'trip_mangrove',
  'University of Toronto': 'trip_szu', 'International Centre': 'trip_expo', 'Sunnybrook Park': 'trip_bijia', 'Frenchman\'s Bay': 'trip_jiaochang',
  'CNE Ferris Wheel': 'trip_wheel', 'First Canadian Place': 'trip_pingan', 'Harbour Castle Hotel': 'trip_guomao', 'Reference Library': 'trip_library', 'Yonge-Eglinton Centre': 'trip_uptown', 'Oshawa GM Plant': 'trip_pingshan',
});

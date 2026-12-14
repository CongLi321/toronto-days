// 上班时的“关键时刻”：工位上冒出一件事，给三个选择，每个选择靠一项能力（或者纯靠运气），
// 界面上标出成功率。成了这一班多拿，砸了少拿。不选也行，事情自己过去，工资照常。
// 机制参考的是同类城市生活游戏里“上班遇到突发状况”的玩法；内容全部是多伦多职场的。
import type { Skill } from './data';

export interface MomentOpt {
  /** 按钮上的字 */ label: string;
  /** 靠哪项能力；luck = 纯看运气 */ by: Skill | 'luck';
  /** 能力为 0 时的成功率（0–1） */ base: number;
  /** 成了 / 砸了，这一班工资乘多少 */ win: number; lose: number;
  /** 成了 / 砸了各说一句 */ ok: string; bad: string;
}
export interface Moment { id: string; /** 只在这些工作上出现；不写就是哪份工都可能遇到 */ jobs?: string[]; title: string; text: string; opts: [MomentOpt, MomentOpt, MomentOpt] }

/** 每一级能力加多少成功率 */
export const MOMENT_PER_SKILL = 0.06;
/** 成功率：基础 + 能力加成，夹在 5%–95% 之间 */
export function momentOdds(o: MomentOpt, skills: Partial<Record<Skill, number>>): number {
  const lv = o.by === 'luck' ? 0 : Math.max(0, Math.min(10, skills[o.by] || 0));
  return Math.max(0.05, Math.min(0.95, o.base + lv * MOMENT_PER_SKILL));
}
export const BY_NAME: Record<Skill | 'luck', string> = { fit: 'Fitness', talk: 'Charisma', code: 'Tech', cook: 'Cooking', biz: 'Business Sense', luck: 'Luck' };

export const MOMENTS: Moment[] = [
  // ── 哪份工都可能遇到 ──
  { id: 'pie', title: 'The boss is making promises again', text: '"If this project lands, everyone gets a share at year-end." He looks at you, waiting for a yes. Overtime again tonight.',
    opts: [
      { label: 'Negotiate on the spot: overtime pay goes in writing first', by: 'talk', base: 0.3, win: 1.3, lose: 0.9, ok: 'The boss pauses, then emails the whole team: "time and a half".', bad: '"We\'re a family here." You get a speech about team spirit and nothing else this shift.' },
      { label: 'Head down, finish it, leave on the dot', by: 'fit', base: 0.5, win: 1.15, lose: 0.95, ok: 'Work done. At six sharp you\'re already on the GO train.', bad: 'Not finished. You\'re kept until nine, and dinner is a cold slice of pizza.' },
      { label: 'Nod along, then coast until quitting time', by: 'luck', base: 0.6, win: 1.05, lose: 0.85, ok: 'Nobody notices. Another day of getting paid for bathroom breaks.', bad: 'The boss walks right behind you, and your screen is all social media.' },
    ] },
  { id: 'blame', title: 'A coworker pins the blame on you', text: 'At the weekly meeting, someone from the next team says, "The main issue is that their side fell behind." Everyone turns to look at you.',
    opts: [
      { label: 'Put the chat history up on the big screen', by: 'talk', base: 0.35, win: 1.25, lose: 0.9, ok: 'The timeline is crystal clear. The room is silent for three seconds. Blame returned to sender.', bad: 'You scroll forever and can\'t find that message. The more you explain, the worse it looks.' },
      { label: 'Take the blame for now, fix the problem after', by: 'code', base: 0.4, win: 1.2, lose: 0.95, ok: 'Fixed before quitting time. Your team lead quietly sends you a little bonus.', bad: 'Halfway through the fix you find it wasn\'t your side\'s problem. All that for nothing.' },
      { label: 'Stay quiet and let them talk', by: 'luck', base: 0.5, win: 1, lose: 0.85, ok: 'Your team lead figures it out. Nobody brings it up again.', bad: 'And just like that, the blame goes into the weekly report.' },
    ] },
  { id: 'typhoon', title: 'Rush shipment before the blizzard', text: 'The forecast calls for a blizzard warning tomorrow night. If this shipment doesn\'t leave today, it waits until next week. The whole department is watching the clock.',
    opts: [
      { label: 'Lead the loading and move as much as you can', by: 'fit', base: 0.4, win: 1.3, lose: 0.9, ok: 'The last truck pulls out just before the gate closes. The whole team claps.', bad: 'You tweak your back, and the load still isn\'t done.' },
      { label: 'Call the trucking dispatcher and ask them to wait', by: 'talk', base: 0.35, win: 1.25, lose: 0.9, ok: '"Bud, you should\'ve said so sooner." The dispatcher agrees to hold the truck an hour.', bad: 'The voice on the phone says: the blizzard won\'t wait, and neither will I.' },
      { label: 'Do the math and ship the high-margin goods first', by: 'biz', base: 0.4, win: 1.2, lose: 0.95, ok: 'The half that ships turns out to be the half that makes the most money.', bad: 'You spend half an hour on the math. The truck has already left.' },
    ] },
  { id: 'newbie', title: 'The new kid is stuck', text: 'He\'s been staring at the same problem for an hour, too scared to ask. Your own work isn\'t done either.',
    opts: [
      { label: 'Drop what you\'re doing and walk him through it', by: 'talk', base: 0.45, win: 1.2, lose: 0.9, ok: 'Ten minutes and it clicks. He says: thanks, coffee\'s on me. Double-double?', bad: 'Half an hour in he still doesn\'t get it, and your own work is sunk too.' },
      { label: 'Just do it for him', by: 'code', base: 0.4, win: 1.15, lose: 0.9, ok: 'Done in no time. The team lead walks by and says, "Not bad."', bad: 'Now you\'re stuck too. The two of you stare at the screen together.' },
      { label: 'Toss him a link and get back to work', by: 'luck', base: 0.7, win: 1.05, lose: 0.95, ok: 'He figures it out on his own. Nobody bothers anybody. Nice.', bad: 'He still can\'t do it, and the job lands on you anyway.' },
    ] },
  // ── 写字楼 ──
  { id: 'proddown', jobs: ['dev', 'pm', 'designer', 'hardware', 'analyst', 'ecom'], title: 'Production is down', text: 'A row of red exclamation marks in the group chat: the app won\'t open, and people are already complaining online. The boss is calling you right now.',
    opts: [
      { label: 'Roll back to the last version', by: 'luck', base: 0.56, win: 1.2, lose: 0.9, ok: 'Rollback works. Back up in five minutes. No all-nighter tonight.', bad: 'The rollback script is broken too. Now it\'s really down.' },
      { label: 'Debug it live in production', by: 'code', base: 0.22, win: 1.45, lose: 0.8, ok: 'You stare at the logs for three minutes and change one line. The whole company knows you saved the day.', bad: 'You change the wrong config, and another service goes down with it.' },
      { label: 'Say the intern deployed it', by: 'talk', base: 0.1, win: 1.1, lose: 0.7, ok: 'Somehow nobody checks the commit history.', bad: 'The commit has your name on it. The whole team sees it.' },
    ] },
  { id: 'demo', jobs: ['dev', 'pm', 'designer', 'hardware', 'pilot'], title: 'Investor demo tomorrow morning', text: 'The demo build still won\'t run. The product manager says, "Just make it look like it runs."',
    opts: [
      { label: 'Pull an all-nighter and build it for real', by: 'code', base: 0.25, win: 1.4, lose: 0.85, ok: 'It runs at 4 a.m. You watch the sun come up over Liberty Village.', bad: 'Dawn comes and it still throws errors. You fall asleep at your desk.' },
      { label: 'Put up a fake screen to get through it', by: 'biz', base: 0.45, win: 1.2, lose: 0.8, ok: 'The investor taps three times, exactly the three taps you prepared.', bad: 'The investor taps a fourth time.' },
      { label: 'Tell the boss the truth: it won\'t be done', by: 'talk', base: 0.4, win: 1.15, lose: 0.95, ok: 'The demo moves to Friday. The boss says: tell me sooner next time.', bad: '"I don\'t want to hear problems. I want results."' },
    ] },
  // ── 厂里 ──
  { id: 'qc', jobs: ['line', 'sort', 'pc', 'port'], title: 'QC pulls your box', text: 'The QC inspector walks over with her calipers. There are two pieces in your box you aren\'t so sure about yourself.',
    opts: [
      { label: 'Pull them out and rework them yourself', by: 'fit', base: 0.5, win: 1.15, lose: 0.95, ok: 'The rework makes it in time. She ticks the sheet.', bad: 'The rework throws off your pace, and you miss this hour\'s quota.' },
      { label: 'Make small talk with her', by: 'talk', base: 0.3, win: 1.2, lose: 0.85, ok: '"You\'re a Raptors fan too?" She pulls the box next to yours.', bad: 'She chats and measures at the same time, and finds both.' },
      { label: 'Bet she won\'t pick those two', by: 'luck', base: 0.6, win: 1.05, lose: 0.8, ok: 'She pulls five. Every one passes.', bad: 'The very first one she pulls. The whole line stops and waits for you.' },
    ] },
  { id: 'overtime', jobs: ['line', 'sort', 'port', 'courier', 'daily'], title: 'The line lead needs someone for the night shift', text: '"Who\'s covering tonight\'s night shift? Extra hundred." No hands go up. The line lead\'s eyes land on you.',
    opts: [
      { label: 'I\'ll do it, but for an extra hundred and fifty', by: 'talk', base: 0.35, win: 1.35, lose: 1, ok: 'The line lead swears, then writes one-fifty in the book.', bad: '"A hundred. Take it or leave it." You take it anyway.' },
      { label: 'Just take it, your body can handle it', by: 'fit', base: 0.55, win: 1.25, lose: 0.9, ok: 'You make it through. Outside the plant gate in the morning, the coffee truck is just pulling up.', bad: 'You nod off at 3 a.m. and get written up.' },
      { label: 'Look down and pretend not to hear', by: 'luck', base: 0.65, win: 1, lose: 0.9, ok: 'Carlos next to you puts his hand up.', bad: '"You, then."' },
    ] },
  // ── 跟客人打交道 ──
  { id: 'complaint', jobs: ['waiter', 'tea', 'barista', 'dimsum', 'cs', 'cabin', 'ground', 'guide'], title: 'A customer blows up', text: '"Get your manager out here!" The whole place is staring. The manager happens to be off today.',
    opts: [
      { label: 'Apologize first, then explain what happened', by: 'talk', base: 0.45, win: 1.25, lose: 0.9, ok: 'The customer cools down halfway, and even says thanks on the way out.', bad: '"What kind of attitude is that?" He pulls out his phone and starts recording.' },
      { label: 'Pay for a free one out of your own pocket', by: 'biz', base: 0.55, win: 1.1, lose: 0.9, ok: 'One free drink for one good review. Worth it.', bad: 'The freebie goes out, and the bad review gets written anyway.' },
      { label: 'Remake it so well there\'s nothing to pick at', by: 'cook', base: 0.4, win: 1.3, lose: 0.9, ok: 'He takes a bite, says nothing more, and finishes the whole thing.', bad: 'Your hand slips, and it\'s saltier than the last one.' },
    ] },
  { id: 'rush', jobs: ['waiter', 'tea', 'barista', 'dimsum', 'rider', 'courier'], title: 'Mealtime rush', text: 'Order slips are spilling across the floor, couriers are lined up at the door, and the phone won\'t stop ringing with people chasing orders.',
    opts: [
      { label: 'Keep your hands moving and clear them one by one', by: 'fit', base: 0.45, win: 1.3, lose: 0.9, ok: 'By the time the last order goes out, you could wring out your T-shirt.', bad: 'You miss two orders, and the platform docks your pay.' },
      { label: 'Reorder the queue and do the quick ones first', by: 'biz', base: 0.4, win: 1.25, lose: 0.95, ok: 'The line is suddenly half as long. The manager gives you a second look.', bad: 'The order gets scrambled, and the customer who waited longest walks out.' },
      { label: 'Have a word with the couriers and ask for five more minutes', by: 'talk', base: 0.4, win: 1.15, lose: 0.9, ok: '"We\'re all just trying to make rent. We get it." They explain things to the customers for you.', bad: '"Late fees come out of MY pay!"' },
    ] },
  // ── 做生意的 ──
  { id: 'haggle', jobs: ['boss', 'sales', 'jewel', 'agent', 'flyer', 'painter'], title: 'A big client wants a discount', text: 'He slides the calculator over. It shows 70% of your quote. "At this price I order right now. Everyone else charges this."',
    opts: [
      { label: 'Hold your price and explain what makes it worth it', by: 'talk', base: 0.3, win: 1.4, lose: 0.85, ok: 'He finishes his coffee and says: fine, your price.', bad: 'He gets up and leaves without looking back.' },
      { label: 'Same price, but throw in accessories and service', by: 'biz', base: 0.45, win: 1.25, lose: 0.95, ok: 'He saves face, you keep your margin. Signed on the spot.', bad: 'He takes the freebies and still wants 30% off.' },
      { label: 'Bet he\'s bluffing and go do something else', by: 'luck', base: 0.4, win: 1.3, lose: 0.8, ok: 'Five minutes later he comes back on his own.', bad: 'He really does go to the shop next door.' },
    ] },
  { id: 'zougui', jobs: ['boss', 'flyer', 'daily', 'painter'], title: 'Someone yells "By-law!"', text: 'A shout comes from the corner. Half your goods are still laid out.',
    opts: [
      { label: 'Scoop it all up and run', by: 'fit', base: 0.5, win: 1.15, lose: 0.8, ok: 'Two laneways later, you haven\'t lost a thing.', bad: 'You lose a shoe, and they still seize a box of your goods.' },
      { label: 'Don\'t run. Politely say you\'re packing up right now', by: 'talk', base: 0.35, win: 1.1, lose: 0.85, ok: '"Watch it next time." They keep walking.', bad: 'They write you a ticket. Today\'s work was for nothing.' },
      { label: 'Bet they won\'t come down this laneway', by: 'luck', base: 0.45, win: 1.25, lose: 0.75, ok: 'The truck turns the other way. You sell for another half hour.', bad: 'The truck stops right in front of you.' },
    ] },
  // ── 直播、网约车、保安、老师、护士 ──
  { id: 'live', jobs: ['streamer', 'ecom'], title: 'Livestream fail', text: 'You\'ve just said "nothing sticks to this pan" when the egg sticks to the pan. The chat is flying and the viewer count is dropping.',
    opts: [
      { label: 'Laugh at yourself and keep going', by: 'talk', base: 0.4, win: 1.4, lose: 0.85, ok: '"Folks, that\'s called keeping it real." The moment gets clipped and shared, and orders actually go up.', bad: 'Nobody laughs. The chat is all "refund".' },
      { label: 'Slash the price again on the spot', by: 'biz', base: 0.5, win: 1.2, lose: 0.85, ok: 'The stock clears, and the boss doesn\'t yell at you.', bad: 'Every sale loses money. The boss is on the phone backstage.' },
      { label: 'Pretend you lost connection', by: 'luck', base: 0.35, win: 1, lose: 0.75, ok: 'You go live again and nobody mentions what happened.', bad: '"Streamer ran away" is trending locally.' },
    ] },
  { id: 'passenger', jobs: ['driver', 'rider', 'courier', 'security'], title: 'A passenger wants an illegal turn', text: '"Driver, just pull a U-turn up ahead and we\'re there. I\'ve got a GO train to catch." Ahead is a solid line on Bloor St, with a traffic camera right overhead.',
    opts: [
      { label: 'No U-turn. Explain that going around adds only three minutes', by: 'talk', base: 0.5, win: 1.15, lose: 0.9, ok: 'He grumbles a bit, but gives you five stars in the end.', bad: 'You get yelled at all the way to North York, plus a bad review.' },
      { label: 'Take the side street you know', by: 'biz', base: 0.4, win: 1.3, lose: 0.9, ok: 'You cut through Parkdale and arrive two minutes early. He tips an extra ten.', bad: 'The side street is torn up for watermain work. Total gridlock.' },
      { label: 'Make the U-turn and bet the camera is off', by: 'luck', base: 0.3, win: 1.2, lose: 0.6, ok: 'No flash.', bad: 'It flashes. The fine is more than you make this shift.' },
    ] },
  { id: 'gate', jobs: ['guard', 'security'], title: 'A resident won\'t sign in', text: 'An unregistered car is blocking the gate, with five or six more lined up behind. "I\'ve lived here ten years. You\'re new, aren\'t you?"',
    opts: [
      { label: 'Stay polite and sign him in by the book', by: 'talk', base: 0.45, win: 1.2, lose: 0.9, ok: 'He signs, and even says thanks.', bad: 'He phones the property manager to complain.' },
      { label: 'Stand in front of the car: no sign-in, no gate', by: 'fit', base: 0.35, win: 1.25, lose: 0.85, ok: 'After a two-minute standoff he rolls down the window and gives his unit number.', bad: 'The cars behind start honking, and the manager comes out and pulls you aside.' },
      { label: 'Lift the gate and pretend you saw nothing', by: 'luck', base: 0.6, win: 1, lose: 0.8, ok: 'Nobody follows up.', bad: 'Your supervisor sees it on camera.' },
    ] },
  { id: 'parent', jobs: ['teacher', 'nurse'], title: 'A family member corners you', text: '"Everyone else is doing fine, so why is nothing working for ours?" More and more people gather in the hallway.',
    opts: [
      { label: 'Bring out the records and go through them one by one', by: 'talk', base: 0.45, win: 1.25, lose: 0.9, ok: 'By the third point, her tone softens.', bad: '"I don\'t want to hear all that. I want an answer."' },
      { label: 'Do it again right there, in front of her', by: 'code', base: 0.35, win: 1.3, lose: 0.9, ok: 'She understands, and says sorry.', bad: 'The more you rush, the more goes wrong. It gets uglier.' },
      { label: 'Ask your supervisor to step in', by: 'luck', base: 0.6, win: 1.05, lose: 0.9, ok: 'Your supervisor talks them down in two sentences.', bad: 'Your supervisor says: you can\'t handle something this small?' },
    ] },
];

/** 这份工今天会遇到哪一件：先挑专属的，没有就从通用的里挑 */
export function pickMoment(job: string, rnd: () => number = Math.random): number {
  const own = MOMENTS.map((m, i) => (m.jobs?.includes(job) ? i : -1)).filter((i) => i >= 0);
  const common = MOMENTS.map((m, i) => (!m.jobs ? i : -1)).filter((i) => i >= 0);
  const pool = own.length && rnd() < 0.7 ? own : common;
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
}

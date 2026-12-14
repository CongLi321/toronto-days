// What a resident says when no language model is answering (no API key on the server, rate limit, network down).
// Written lines, but put together from what is true right now: who they are (job, where they came from, how long they have been here, what they like),
// where they are and why (residents.ts sceneOf: at work, eating, out for fun, on an errand), the time of day, the weather, and one of the places the player can
// actually walk into (townScenes.ts), so a tip never points at a door that does not open.
// Pure text and arithmetic: no browser, no network. Tests: townfolk.test.ts.
import { DISTRICTS, PLACE_DEFS, type DistrictId } from './data';
import { RESIDENT_COUNT, STAFF_BASE, h01, sceneOf, type Resident } from './residents';
import { hobbyName, type Going } from './routine';
import { insideOfPlace } from './placeInside';
import { SPOTS } from './spots';
import { doorScenes, type DoorScene, type SceneCat } from './townScenes';

/** What the lines may use. Everything is optional except the clock */
export interface TalkCtx {
  /** now (ms) */ ms: number; /** the street or landmark the player is in */ district?: string; /** the room the player is in (its place id), when indoors */ place?: string;
  /** today's weather in words (data.ts weatherOf) and the season */ weather?: string; season?: string; /** the player arrived today */ firstDay?: boolean;
  /** things people say on this street (talk.ts streetLines) */ lines?: readonly string[]; /** how many times the player has spoken to them before */ n?: number;
}

const streetName = (d: string | undefined): string => (d && (DISTRICTS[d as DistrictId]?.name || SPOTS[d]?.name)) || 'Toronto';
const TITLES = new Map<string, string>();
/** What a room is called: the name on its door (the same title the room shows when you walk in: "Momo House", not the place's generic name), or the landmark's name */
export function placeName(x: Pick<DoorScene, 'd' | 'place' | 'spot'>): string {
  if (x.spot) return SPOTS[x.d]?.name || streetName(x.d);
  const k = x.d + '|' + x.place; let t = TITLES.get(k);
  if (t === undefined) { t = insideOfPlace(x.d, x.place)?.title || PLACE_DEFS[x.place]?.name || streetName(x.d); TITLES.set(k, t); }
  return t;
}
/** The name they answer to in conversation: "Dave", "Mrs. Gallagher", "Auntie Rosa" */
export const callName = (r: Pick<Resident, 'name'>): string => (/^(Mr\.|Mrs\.|Ms\.|Dr\.|Auntie|Uncle|Granny|Chef) /.test(r.name) ? r.name : r.name.split(' ')[0]);
const pickBy = <T,>(list: readonly T[], u: number): T => list[Math.min(list.length - 1, Math.max(0, Math.floor(u * list.length)))];

/** Where this resident is and what they are doing there, as they would say it ("I'm on shift", "grabbing a bite at Momo House") */
export function doingLine(r: Resident, ctx: TalkCtx): string {
  if (r.i >= STAFF_BASE) return 'I\'m on shift here';
  if (r.i >= RESIDENT_COUNT) return 'I live right here';
  const g: Going | null = sceneOf(r.i, ctx.ms);
  if (!g) return 'I\'m having a quiet one at home';
  const at = g.place ? placeName({ d: g.d, place: g.place, spot: !!SPOTS[g.d] }) : streetName(g.d);
  return g.why === 'work' ? (g.place ? `I\'m on shift at ${at}` : `I\'m working around ${at} today`)
    : g.why === 'meal' ? `I\'m grabbing a bite at ${at}` : g.why === 'hobby' ? `I came out to ${at} to unwind` : g.why === 'errand' ? `I\'m running an errand at ${at}` : `I\'m just out for a walk around ${at}`;
}

const TIP: Record<SceneCat, string[]> = {
  eat: ['If you\'re hungry, {p} on {s} does the job.', 'Try {p} on {s}. I end up there more than I should.'],
  fun: ['When you want a break, {p} on {s} is worth it.', 'Go see {p} on {s} some evening.'],
  errand: ['If you need anything, {p} on {s} has you covered.', 'Bookmark {p} on {s}. You\'ll need it sooner or later.'],
  other: ['Have you been to {p} on {s} yet? Worth knowing where it is.', 'Walk by {p} on {s} when you get the chance.'],
};
/**
 * One tip about a place the player can walk into. Prefers a door on the street they are standing on (not the room they are already in), then one of this resident's
 * usual streets, then anywhere in town; want narrows it to places to eat / have fun / run errands. Returns '' only when the town has no doors at all.
 */
export function tipLine(r: Resident, ctx: TalkCtx, want?: SceneCat): string {
  const all = doorScenes().filter((x) => !(x.d === ctx.district && x.place === ctx.place)), pool0 = want ? all.filter((x) => x.cat === want) : all, pool = pool0.length ? pool0 : all;
  if (!pool.length) return '';
  const here = pool.filter((x) => x.d === ctx.district), mine = pool.filter((x) => r.haunts.includes(x.d as DistrictId));
  const from = here.length ? here : mine.length ? mine : pool, x = pickBy(from, h01(r.i * 31 + 7, (ctx.n || 0) + (want ? want.length : 0)));
  if (x.spot) return pickBy([`${placeName(x)} is worth the trip. It\'s on the city map.`, `Have you been up to ${placeName(x)}? Find it on the map.`], h01(r.i, 91 + (ctx.n || 0)));
  return pickBy(TIP[x.cat], h01(r.i, 90 + (ctx.n || 0))).replace('{p}', placeName(x)).replace('{s}', streetName(x.d));
}

const years = (r: Resident): string => (r.years <= 0 ? 'I only got to Toronto this year' : r.years === 1 ? 'I\'ve been in Toronto about a year' : `I\'ve been in Toronto ${r.years} years now`);
const weatherLine = (ctx: TalkCtx): string => {
  const s = ctx.season, w = ctx.weather ? ctx.weather.replace(/[.。]+$/, '') : '';
  const tail = s === 'Winter' ? 'Layers. That\'s the whole secret.' : s === 'Summer' ? 'Patio weather, finally.' : s === 'Spring' ? 'Give it a week and it\'ll change again.' : s === 'Fall' ? 'Best time of year, if you ask me.' : 'You get used to it.';
  return w ? `${w}, they said. ${tail}` : `Toronto weather. ${tail}`;
};
const jobLine = (r: Resident): string => {
  if (/retired/i.test(r.job)) return 'I\'m retired. Mostly I mind the grandkids, and they keep me busier than work ever did.';
  if (/job hunting/i.test(r.job)) return 'Between jobs right now. Sending out resumes every morning.';
  if (/student/i.test(r.job)) return `I\'m a ${r.job.toLowerCase().replace(/\bu of t\b/, 'U of T').replace(/\btmu\b/, 'TMU').replace(/\byork\b/, 'York')}. Classes, labs, and a part-time shift on the side.`;
  const shift = r.rhythm === 'early' ? 'Early shifts, so I\'m up before the streetcars.' : r.rhythm === 'night' ? 'Mostly nights. You get used to sleeping through the day.' : r.rhythm === 'free' ? 'My hours are all over the place.' : 'Regular hours, more or less.';
  return `I work as ${/^[aeiou]/i.test(r.job) ? 'an' : 'a'} ${r.job}. ${shift}`;
};
const hobbyLine = (r: Resident): string => (r.hobbies.length ? `When I\'m off? ${r.hobbies.map(hobbyName).join(', or ').toLowerCase()}.` : 'When I\'m off I mostly stay in, to be honest.');

/** What the player is asking about, by the words in it. First match wins */
const TOPICS: [RegExp, (r: Resident, c: TalkCtx) => string][] = [
  [/\b(bye|goodbye|see (you|ya)|gotta go|got to go|later|good night)\b/i, (r, c) => `Take care. See you around ${streetName(c.district)}.`],
  [/\b(thanks|thank you|thx|cheers|appreciate)\b/i, () => 'Anytime. That\'s what neighbours are for.'],
  [/\b(your name|who are you|call you)\b/i, (r) => `I\'m ${callName(r)}. And you are?`],
  [/\b(how old|your age)\b/i, (r) => `${r.age}. Don\'t spread it around.`],
  [/\b(job|work|living|career|shift|boss|what do you do)\b/i, (r) => jobLine(r)],
  [/\b(eat|food|hungry|restaurant|lunch|dinner|breakfast|coffee|drink|snack)\b/i, (r, c) => tipLine(r, c, 'eat') || 'There\'s always something good a block or two over.'],
  [/\b(from|hometown|how long|born|grow up|grew up|back home|immigra\w*|newcomer)\b/i, (r) => `I\'m from ${r.from}. ${years(r)}.`],
  [/\b(where do you live|you live|your (place|home|apartment|neighbou?rhood)|rent|landlord)\b/i, (r) => `I live over by ${streetName(r.home)}. Rent\'s what it is, but I like the block.`],
  [/\b(weather|cold|hot|snow|rain|winter|summer|freezing|humid)\b/i, (r, c) => weatherLine(c)],
  [/\b(hobb\w*|free time|for fun|weekends?|bored|days? off)\b/i, (r, c) => `${hobbyLine(r)} ${tipLine(r, c, 'fun')}`.trim()],
  [/\b(where|recommend|suggest|tips?|advice|new here|just (got|arrived|moved)|first day|what (should|can) i|show me|things to do)\b/i, (r, c) => tipLine(r, c) || 'Walk around. This city shows itself block by block.'],
  [/\b(live|rent|landlord|neighbou?rhood|apartment|condo|house|home|area)\b/i, (r) => `I live over by ${streetName(r.home)}. Rent\'s what it is, but I like the block.`],
  [/\b(how are you|how\'s it going|how is it going|what\'s up|whats up|how was your day|how\'s your day)\b/i, (r, c) => `Not bad. ${doingLine(r, c)}. You?`],
  [/^(hi|hey|hello|yo|sup|good (morning|afternoon|evening)|morning|evening)\b/i, (r, c) => `Hey. ${doingLine(r, c)}. How about you?`],
];
/**
 * A written reply to what the player just said. Answers the question when it can tell what it is about (work, food, where they are from, the weather, where to go…);
 * otherwise makes small talk in turn: their own catchphrase, something people say on this street, what they are up to, a tip, a question back.
 * The same person gives the same answer to the same question at the same moment (no dice), and never more than a couple of short sentences.
 */
export function scriptedReply(r: Resident, text: string, ctx: TalkCtx): string {
  const q = text.trim();
  for (const [re, say] of TOPICS) if (re.test(q)) { const out = say(r, ctx); if (out) return out; }
  const n = ctx.n || 0, lines = (ctx.lines || []).filter((l) => l !== r.say);
  const turn = [r.say, lines.length ? lines[(r.i + n) % lines.length] : `${doingLine(r, ctx)}.`, `${doingLine(r, ctx)}. You?`, tipLine(r, ctx) || r.say, `${years(r)}. What about you, how are you finding it?`, lines.length > 1 ? lines[(r.i + n + 1) % lines.length] : hobbyLine(r)];
  return turn[n % turn.length] || r.say;
}

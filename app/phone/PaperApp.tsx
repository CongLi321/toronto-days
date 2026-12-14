'use client';
import { useEffect } from 'react';
import { EVENTS, JOBS, seasonOf, weatherOf } from '../data';
import { send, useNet } from '../net';
import { slangOfDay } from '../slang';
import { STOCKS, closeOf, indexAt, lastTradingDay } from '../stocks';
import { clock, dayOf, todayGem, useGame } from '../store';
import { Head } from './ui';
import { goldMove, goldPrice } from '../gold';
import { wageLine } from '../pay';

// Headlines for days with no special event. All made up for the game: the everyday news of this city (transit, housing, weather, festivals, the lake).
// [section, headline, body]
const FILLER: [string, string, string][] = [
  ['Transit', 'Morning rush sets another GO train ridership record', 'At Sheppard-Yonge the lineup for Lakeshore West stretched up the stairs. The TTC\'s advice: travel off-peak, or just leave earlier.'],
  ['Housing', 'Another row of Parkdale walk-ups slated for renovation', 'The owners say the work will add elevators and fire exits. Tenants have one question: does the rent go up?'],
  ['City', 'Council votes to extend patio season into October', 'Restaurants can keep their curb-lane patios a month longer. Heaters are extra, and so is the sweater.'],
  ['Nature', 'Trumpeter swans are back on Lake Ontario', 'The swans have returned for the winter. Birders with long lenses lined the boardwalk first thing in the morning.'],
  ['City', 'Library branches to stay open until 10 p.m.', 'More and more people come to study after work. One librarian says some are prepping for licensing exams, some are writing code, and some are there for the free Wi-Fi.'],
  ['Food', 'Peach season: Niagara baskets sell out by noon', 'Trucked in fresh from Niagara and gone before lunch. A grocer\'s reminder: ripe peaches bruise, so don\'t stack them, and eat them over the sink.'],
  ['Small business', 'Weekend market vendor sells 300 lemonades a day', 'Sam works an office job all week and runs a stall on Saturdays. "It pays for my TFSA," he says.'],
  ['Transit', 'Couriers line up to register their e-bikes', 'Registration points are open in the major shopping areas. Riding unregistered means a $50 ticket each time.'],
  ['Work', 'Liberty Village at 10 p.m.: lights still on', 'Our reporter counted: at 10 p.m., more than half the office windows were still lit. The late-night shawarma place downstairs does the best business on the block.'],
  ['Travel', 'Holiday travel: Pearson expects its busiest week', 'The airport\'s advice for the long weekend: arrive three hours early, and take the train if you can.'],
  ['Border', 'Long lineups at the border again this weekend', 'Shoppers up from Buffalo packed the malls. One restaurant owner says Saturday tables need booking three days ahead.'],
  ['City', 'St. Lawrence Market reopens its north hall', 'Brand new building, same Saturday farmers. Long-time locals say: as long as the peameal bacon sandwich stand is still there.'],
  ['Arts', 'Guild Park sculptor finishes a year-long carving', 'The limestone came from a demolished bank on Bay Street. After twenty years, she says, she knows where the next chisel stroke goes with her eyes closed.'],
  ['Outdoors', 'Record weekend crowds at the Scarborough Bluffs', 'There was a lineup on the trail. Park staff remind visitors: stay back from the edge, and bring water.'],
  ['Port', 'A lake freighter ties up in the Port Lands', 'The ship is longer than two football fields. A dock worker says ships wait for no one: if it ties up at midnight, the unloading starts at midnight.'],
  ['Festivals', 'Free concert in the park this weekend', 'A lawn music festival at Queen\'s Park: bring a blanket and listen. Organizers say Toronto has more parks than you think.'],
  ['Transit', 'Streetcar track work closes King and Spadina', 'The intersection is shut for three weeks. The 504 and 510 are on detour, and shuttle buses are running.'],
  ['Transit', 'More of the city\'s cabs go electric', 'One cabbie says the only catch is finding somewhere to eat while it charges.'],
  ['Housing', 'Community housing draw: thousands apply for a few hundred units', 'One applicant who wasn\'t picked says: no worries, I\'ll try again next round. I\'m used to it.'],
  ['Food', 'Maple syrup season begins', 'Sugar shacks north of the city are open for pancake breakfasts. One old sugar-maker says his family has tapped the same trees for four generations.'],
  ['Weather', 'After the storm, blue skies again', 'Residents are posting photos of the "Toronto blue" sky. The weather office says tomorrow and the day after will be just as nice.'],
  ['Housing', 'Average one-bedroom rent holds steady this month', 'It is the third month without an increase. Renters say steady is not the same as affordable.'],
  ['City', 'Raccoon rides the GO train two stops, gets off at Bloor', 'Commuters filmed it. The TTC confirmed the raccoon did not pay a fare.'],
  ['Roads', 'Gardiner lane closures start Monday', 'Two lanes are closed for repairs until spring. The city\'s advice: take transit. Drivers\' reply: they would if it weren\'t on detour too.'],
];
/** Transit notices for ordinary days (made up; the day's real delay, when there is one, is the game event `metro`) */
const TTC_NOTES = [
  'Lakeshore West: good service. Lakeshore East: trains are holding at Broadview for a few minutes.',
  '504 King: detour via Queen for track work. Allow an extra ten minutes.',
  'All lines running. Blue Night service starts at 1:30 a.m.',
  'Lakeshore East: slower than normal speeds between Keele and High Park while crews inspect the track.',
  '510 Spadina: buses replace streetcars south of College this weekend.',
  'Elevator out of service at Queen station. Use Dundas for step-free access.',
  'Good service on all GO lines. Expect crowding on the 29 Dufferin bus.',
];
const RIVALS = ['Montreal', 'Ottawa', 'Boston', 'Buffalo', 'Detroit', 'New York', 'Chicago', 'Philadelphia'];
/** Last night's score: made up, the same all day (it is counted off the day number). Hockey and basketball in fall and winter, baseball and soccer in spring and summer */
function scoreOf(day: number): { team: string; line: string; note: string } {
  const cold = seasonOf(day) === 'Fall' || seasonOf(day) === 'Winter', pick = day % 2, h = (day * 2654435761) >>> 0;
  const rival = RIVALS[h % RIVALS.length], win = (h >>> 3) % 5 >= 2;
  const [team, lo, span] = cold ? (pick ? ['Raptors', 96, 22] as const : ['Leafs', 1, 4] as const) : (pick ? ['Toronto FC', 0, 3] as const : ['Blue Jays', 2, 6] as const);
  const a = lo + ((h >>> 6) % span) + 1, b = lo + ((h >>> 11) % span), us = win ? Math.max(a, b + 1) : Math.min(a, b), them = win ? Math.min(a, b) : Math.max(a, b + 1);
  return { team, line: `${team} ${us}, ${rival} ${them}`, note: win ? 'A good night to have stayed up for it.' : team === 'Leafs' ? 'There is always next game. There is always next year.' : 'They will get them next time.' };
}
/** Weather events that come with an alert banner (data.ts EVENTS ids) */
const ALERTS: Record<string, string> = { typhoon: 'Blizzard warning', huinan: 'Freezing rain warning', rain: 'Rainfall warning', heat: 'Heat warning' };

/** 6ix News (the `paper` app): one edition a day, written from the day's game state */
export default function PaperApp({ back }: { back: () => void }) {
  const mins = useGame((s) => s.mins), event = useGame((s) => s.event), gem = useGame((s) => s.gem), job = useGame((s) => s.job);
  const rank = useNet((s) => s.rank.list), status = useNet((s) => s.status);
  useEffect(() => { if (status === 'on') send({ t: 'rank.list' }); }, [status]);
  const day = dayOf(mins), c = clock(mins);
  const evId = event.day === day ? event.id : null, ev = evId ? EVENTS[evId] : null;
  const fill = FILLER[day % FILLER.length];
  const head = ev ? ['Today', ev.name, ev.text] : fill;
  // Weather comes from the same place as the top bar (weatherOf), so the two never disagree
  const wx = weatherOf(day, evId), alert = evId ? ALERTS[evId] : '';
  // Yesterday's market: biggest gainer and biggest loser
  const td = lastTradingDay(day); /* markets are closed on weekends: Monday's edition reports Friday, otherwise every move is 0 */
  const moves = Object.keys(STOCKS).map((id) => ({ id, ch: ((closeOf(id, td) - closeOf(id, td - 1)) / closeOf(id, td - 1)) * 100 })).sort((a, b) => b.ch - a.ch);
  const up = moves[0], down = moves[moves.length - 1];
  const word = slangOfDay(day), g = todayGem(), sc = scoreOf(day);
  const ids = Object.keys(JOBS), hireId = ids[(day * 7) % ids.length], hire = JOBS[hireId];
  const pct = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
  return (
    <div className="ph-app">
      <Head title="6ix News" sub={`${c.week} · Day ${c.day} · Toronto edition`} onBack={back} />
      <div className="ph-body news">
        {alert && <div className="nw-alert">⚠️ <b>{alert}</b> in effect for the City of Toronto</div>}
        <div className="nw-wx"><span>{wx.icon}</span><div><b>{wx.temp}°C</b><small>{wx.text}</small></div><em>{seasonOf(day)}</em></div>
        <article className="nw-lead"><em>{head[0]}</em><h3>{head[1]}</h3><p>{head[2]}</p></article>
        <article><em className="ttc">TTC service</em><h3>{evId === 'metro' ? 'Major delay on Lakeshore West' : 'Service updates'}</h3><p>{evId === 'metro' ? 'Shuttle buses are running. Allow at least forty extra minutes.' : evId === 'typhoon' ? 'Streetcars are stuck in the snow and buses are on detour. Avoid travel if you can.' : TTC_NOTES[day % TTC_NOTES.length]}</p></article>
        <article><em className="sp">Sports</em><h3>{sc.line}</h3><p>{sc.note}</p></article>
        <article><em className="mk">Markets</em><h3>6ix Index closes at {indexAt(day * 1440).toFixed(2)}</h3>
          <p>Top gainer: {STOCKS[up.id].name} <b className={up.ch >= 0 ? 'up' : 'dn'}>{pct(up.ch)}</b>. Biggest drop: {STOCKS[down.id].name} <b className={down.ch >= 0 ? 'up' : 'dn'}>{pct(down.ch)}</b>. {up.ch - down.ch < 1 ? 'A narrow range all day: another session of running in place.' : 'Veteran investors say: don\'t chase the highs, and don\'t sell at the bottom.'}</p></article>
        <article><em className="mk">Gold</em><h3>Little India gold today: ${goldPrice(day)} a gram</h3><p>{goldMove(day) === 0 ? 'Unchanged from yesterday. ' : goldMove(day) > 0 ? `Up $${goldMove(day)} from yesterday. The counter clerk says people buy on the way up, so it's busy today. ` : `Down $${-goldMove(day)} from yesterday. The counter clerk says a dip is when the regulars come in. `}To buy or sell, head to the jewellers in Little India.</p></article>
        <article><em>City contest</em><h3>{gem.day === day && gem.found ? 'You\'ve already found today\'s gem' : 'Today\'s treasure hunt clue'}</h3><p>{g.riddle}</p></article>
        <article><em>Word of the day</em><h3>{word.w}</h3><p>{word.mean}</p></article>
        <article><em>Now hiring</em><h3>{hire.name} · {wageLine(hireId)}</h3><p>{hire.desc} ({hire.where}){job ? '' : ' You don\'t have a job yet. Open the Jobs app and take a look.'}</p></article>
        {rank.length > 0 && <article><em>Rich list</em><h3>Today's top three</h3><p>{rank.slice(0, 3).map((r, i) => `${i + 1}. ${r.name} $${Math.round(r.worth).toLocaleString('en-US')}`).join(' · ')}</p></article>}
        <p className="tip">Everything in 6ix News is made up for the game, the scores included. Any resemblance means you're a Torontonian too.</p>
      </div>
    </div>
  );
}

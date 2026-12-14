import { useMemo, useState } from 'react';
import { DISTRICTS, type DistrictId } from '../data';
import { RESIDENT_COUNT, sceneOf } from '../residents';
import { locationLabel, venueName } from './activity';

type LivePlayer = { id: string; name: string; scene: string; at: string; homeOwner?: string; entry?: 'auto' | 'venue' };
export type PresenceSnapshot = { asOf: number; players: LivePlayer[] };
type Counts = { residents: number; players: LivePlayer[] };
type Area = Counts & { rooms: Map<string, Counts> };
const empty = (): Counts => ({ players: [], residents: 0 });
const districtName = (key: string) => DISTRICTS[key as DistrictId]?.name || ({map:'City map', room:'Player homes'}[key]) || key;

function population(snapshot: PresenceSnapshot) {
  const areas = new Map<string, Area>();
  const areaFor = (key: string) => {
    let a = areas.get(key);
    if (!a) { a = { ...empty(), rooms:new Map() }; areas.set(key, a); }
    return a;
  };
  for (const key of ['map','room',...Object.keys(DISTRICTS)]) areaFor(key);
  const add = (district: string, location: string, player?: LivePlayer) => {
    const area = areaFor(district);
    const room = area.rooms.get(location) || empty();
    if (player) { area.players.push(player); room.players.push(player); }
    else { area.residents++; room.residents++; }
    area.rooms.set(location, room);
  };
  for (const p of snapshot.players) {
    const [kind, district, place, entrance] = p.at.split('.');
    const street = p.scene.startsWith('street:') ? p.scene.slice(7) : p.scene;
    if (kind === 'p' && district && place) add(district, venueName(district, place, entrance) + (Number(entrance) > 0 ? ' · entrance ' + (Number(entrance) + 1) : ''), p);
    else if (kind === 's') add(district, locationLabel(p), p);
    else if (kind === 't' || kind === 'h') add('map', locationLabel(p), p);
    else if (p.homeOwner) add('room', locationLabel(p), p);
    else add(street, street === 'room' ? 'At home' : street === 'map' ? 'On the map' : 'Out on the street', p);
  }
  for (let i = 0; i < RESIDENT_COUNT; i++) {
    const loc = sceneOf(i, snapshot.asOf);
    add(loc?.d || 'room', loc?.place ? venueName(loc.d, loc.place) : loc ? 'Out on the street' : 'At home');
  }
  return [...areas].sort((a,b) => b[1].players.length - a[1].players.length || districtName(a[0]).localeCompare(districtName(b[0])));
}

export function PresenceTable({snapshot,openUser}: {snapshot: PresenceSnapshot; openUser:(id:string)=>void}) {
  const [filter, setFilter] = useState('active');
  const areas = useMemo(() => population(snapshot), [snapshot]);
  const visible = areas.filter(([id,area]) => filter === 'all' || (filter === 'active' ? area.players.length > 0 : id === filter));
  return <section className="adm-panel"><div className="adm-tools">
    <div><h3>Online by location</h3><p className="adm-fine">{snapshot.players.length} online player accounts · {RESIDENT_COUNT} simulated residents · Toronto time {new Date(snapshot.asOf).toLocaleTimeString('en-CA',{timeZone:'America/Toronto'})}</p></div>
    <label>Location <select className="adm-input" value={filter} onChange={e=>setFilter(e.target.value)}>
      <option value="active">Places with online players</option><option value="all">All locations</option>
      {[...areas].sort((a,b)=>districtName(a[0]).localeCompare(districtName(b[0]))).map(([key])=><option value={key} key={key}>{districtName(key)}</option>)}
    </select></label></div>
    {!visible.length && <p>No player accounts are connected. Choose a location to see its residents.</p>}
    {visible.map(([key,area])=><details className="adm-location" key={filter+'-'+key} open={filter !== 'all'}>
      <summary><b>{districtName(key)}</b><span>{area.players.length} players · {area.residents} residents</span></summary>
      {area.rooms.size ? <table className="adm-table"><thead><tr><th>Meeting spot</th><th>Players</th><th>Residents</th></tr></thead>
        <tbody>{[...area.rooms].map(([name,room])=><tr key={name}><td>{name}</td><td>{room.players.length}{room.players.map(p=><button key={p.id} className="adm-btn ghost" onClick={()=>openUser(p.id)}>{p.name}{p.entry === 'auto' && ' · Auto-entry'}</button>)}</td><td>{room.residents}</td></tr>)}</tbody></table>
        : <p className="adm-fine">No players or residents here right now.</p>}
    </details>)}
  </section>;
}

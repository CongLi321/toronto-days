import { useMemo, useState } from 'react';
import {
  activityName, arrival, choiceName, definition, elapsed, filters, localDay, localTime, locationId, locationLabel, phaseName, timeline, timestamp, venue,
  type ActivitySnapshot, type Filter, type SavedActivity, type Visit,
} from './activity';
import { PlayerProgress, type SavedProgress } from './PlayerProgress';

function VisitTime({ visit, asOf }: { visit: Visit; asOf: number }) {
  const { start, end } = visit;
  const exit = end === null ? 'now' : localDay(start) === localDay(end) ? localTime(end) : timestamp(end);
  return <span>{localTime(start)} – {exit} · {elapsed((end ?? asOf) - start)}</span>;
}

function SavedTotals({ saved }: { saved: SavedActivity }) {
  return <details className="adm-history-save">
    <summary>Lifetime totals · {saved.places.length} {saved.places.length === 1 ? 'place' : 'places'} · {saved.fish} fish caught</summary>
    <p className="adm-fine">Sorted by count. These undated totals include places the game opened automatically. They cannot tell you where the player is now.</p>
    {saved.places.length > 0 && <ul>{saved.places.map(p => <li key={p.district + '.' + p.place}>
      <span>{venue(p.district, p.place)}<code>{'in:' + p.district + ':' + p.place}</code></span><b>{p.count.toLocaleString('en-CA')} {p.count === 1 ? 'opening' : 'openings'}</b>
    </li>)}</ul>}
  </details>;
}

const pageSize = 24;
const badges = { visit: 'Visit', sport: 'Sport', game: 'Game', task: 'Task', activity: 'Other' };

export function PlayerActivity({ snapshot, refresh, saved, progress, synced }: {
  snapshot: ActivitySnapshot; refresh: () => void; saved?: SavedActivity | null;
  progress?: SavedProgress | null; synced?: number;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [day, setDay] = useState('');
  const [query, setQuery] = useState('');
  const [phase, setPhase] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const { visits, plays, asOf } = snapshot;
  const active = visits.filter(v => v.end === null);
  const latest = active.length ? active : visits.slice().sort((a, b) => (b.end ?? 0) - (a.end ?? 0)).slice(0, 1);
  const rows = useMemo(() => timeline(snapshot, filter, day, query).filter(({entry}) =>
    filter === 'visit' || !phase || ('phase' in entry && entry.phase === phase)), [snapshot, filter, day, query, phase]);
  const hasData = visits.length + plays.length > 0;
  return <section className="adm-history" aria-label="Player activity">
    <div className="adm-history-head">
      <small>Toronto time · Updated {localTime(asOf)}</small>
      <button className="adm-btn" onClick={refresh}>Refresh</button>
    </div>
    {!latest.length && <p className="adm-history-empty">No location recorded yet.</p>}
    {latest.map((v, i) => <div key={i} className={'adm-history-place' + (v.end === null ? ' live' : '')}>
      <small>{v.end === null ? 'Current location' : 'Last recorded location'}</small>
      <strong>{locationLabel(v)}</strong>
      {arrival(v) && <small>{arrival(v)}</small>}
      <code>{locationId(v)}</code>
      <span>{v.end === null ? 'Entered ' + timestamp(v.start) : 'Left ' + timestamp(v.end)} · {elapsed((v.end ?? asOf) - v.start)}</span>
    </div>)}
    {(['sport', 'game'] as const).map(kind => {
      const played = [...new Set(plays.filter(p => p.kind === kind && ['start', 'play', 'finish'].includes(p.phase)).map(p => p.key))];
      return played.length > 0 && <p className="adm-history-sports" key={kind}><b>Recent {kind}s</b> {played.map(id =>
        <button key={id} onClick={() => { setFilter(kind); setPhase(''); setDay(''); setQuery(id); setLimit(pageSize); }}>{activityName(id)}</button>)}</p>;
    })}
    {progress && <PlayerProgress value={progress} synced={synced} />}
    {saved && <SavedTotals saved={saved} />}
    <h3>Activity history</h3>
    <p className="adm-fine">Up to {snapshot.limit} visits and {snapshot.limit} activity records from the past {snapshot.retentionDays} days. Visit times include idle time. A start and a finish appear separately.</p>
    {!hasData ? <p className="adm-history-empty">No recent records. The timeline starts when tracking went live. Earlier visits have no timestamps.</p> : <>
      <div className="adm-history-kinds" role="group" aria-label="Activity type">
        {(Object.keys(filters) as Filter[]).map(k =>
          <button key={k} aria-pressed={filter === k} onClick={() => { setFilter(k); if (k === 'visit') setPhase(''); setLimit(pageSize); }}>{filters[k]}</button>)}
      </div>
      <div className="adm-history-find">
        <input className="adm-input" type="search" aria-label="Search activity, place or ID" placeholder="Name, choice, status or ID" value={query}
          onChange={e => { setQuery(e.target.value); setLimit(pageSize); }} />
        <input className="adm-input" type="date" aria-label="Toronto date" max={localDay(asOf)} value={day}
          onChange={e => { setDay(e.target.value); setLimit(pageSize); }} />
        {filter !== 'visit' && <select className="adm-input" aria-label="Action status" value={phase}
          onChange={e => { setPhase(e.target.value); setLimit(pageSize); }}>
          <option value="">All statuses</option>
          {Object.entries(phaseName).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>}
      </div>
      <div className="adm-history-head">
        <small role="status">{rows.length} {rows.length === 1 ? 'record' : 'records'} · newest first</small>
        {(day || query || phase || filter !== 'all') && <button className="adm-linkbtn" onClick={() => {
          setFilter('all'); setPhase(''); setDay(''); setQuery(''); setLimit(pageSize);
        }}>Clear filters</button>}
      </div>
      {!rows.length && <p className="adm-history-empty">No records match these filters.</p>}
      <ol className="adm-history-list">{rows.slice(0, limit).map(({ entry, time, title, kind, place }, i) =>
        <li key={i}>
          {(!i || localDay(rows[i - 1].time) !== localDay(time)) && <h4>{localDay(time)}</h4>}
          <div className={'adm-history-event ' + kind}>
            <span className="adm-history-badge">{badges[kind]}</span>
            <div>
              {'start' in entry ? <>
                <strong>{title}</strong>
                {arrival(entry) && <span>{arrival(entry)}</span>}
                <small><VisitTime visit={entry} asOf={asOf} /></small>
              </> : <>
                <strong>{title} · {phaseName[entry.phase]}{typeof entry.score === 'number' && ' · ' + entry.score + '/100'}</strong>
                {entry.choice != null && <span>Chose “{choiceName(entry.key, entry.choice)}”</span>}
                {definition(entry.key)?.detail && <small>{definition(entry.key)?.detail}</small>}
                <code>{badges[kind]} ID · {entry.key}</code>
                {entry.matchId && <code>{entry.key.startsWith('meetup:') ? 'Meetup' : 'Match'} ID · {entry.matchId}</code>}
                {(entry.round || entry.gameDay) && <span>{[entry.round && 'Round ' + entry.round, entry.gameDay && 'Game day ' + entry.gameDay].filter(Boolean).join(' · ')}</span>}
                <span>{place}</span>
                <small>{localTime(time)} · {entry.source === 'server' ? 'Server record' : 'Reported by the game client'}</small>
              </>}
              <code>{entry.at ? 'Room' : 'Scene'} ID · {locationId(entry)}</code>
            </div>
          </div>
        </li>
      )}</ol>
      {limit < rows.length && <button className="adm-btn wide" onClick={() => setLimit(n => n + pageSize)}>Show {Math.min(pageSize, rows.length - limit)} older records</button>}
    </>}
  </section>;
}

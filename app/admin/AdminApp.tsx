'use client';
// The password is exchanged once for a short-lived server session.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { POSTERS, posterAt } from '../billboardPosters';
import { netWorth, type Wealth } from '../wealth';
import { PresenceTable, type PresenceSnapshot } from './PresenceTable';
import { PlayerActivity } from './PlayerActivity';
import { arrival, locationLabel, locationId, type ActivitySnapshot, type SavedActivity, type Visit, type Play } from './activity';
import { LatestAction, PlayerId, type SavedProgress } from './PlayerProgress';
import { HOMES, JOBS } from '../data';
import { AD_CATS, AD_SLOTS } from '../../server/adslots.mjs';
import { Link, type Reply } from './link';
import './admin.css';
import { Login, ChangePassword } from './AdminPassword';
import './activity.css';

// ── 服务器回来的东西长什么样 ──
interface UserBrief { email?: string | null; id: string; no: string; name: string; bio: string; banned: boolean; mutedUntil: number; friends: number; created: number; last: number; online: boolean; strikes: number; location?: Visit | null; recentTask?: Play | null; recentGame?: Play | null }
interface Report { id: string; t: number; by: string; byId: string; target: string; targetName: string; reason: string; ref: string; status: 'open' | 'done'; handledBy: string; handledAt: number; note: string; targetState?: UserBrief | null }
interface Post { id: string; uid: string; name: string; app: string; text: string; tag: string; img: string; t: number; likes: number; comments: number; official: boolean }
interface Cmt { i: number; uid: string; name: string; text: string; t: number }
interface Notice { id: string; text: string; t: number; until: number; by: string }
interface Day { d: string; new: number; active: number; posts: number; reports: number; peak: number }
interface Config { posterLinks?: Record<string,string>; maintenance: boolean; maintenanceMsg: string; noNewUsers: boolean; adOff: boolean }
interface Stats {
  meetups?:{accepted:number;completed:number;repeat:number;eligible:number;returned:number};
  roommates?:Record<'visits'|'hosts'|'shares'|'opens'|'pairs'|'next'|'nextPairs'|'returns'|'votes'|'furnished',number>;
  users: number; online: number; posts: number; reports: number; openReports: number; banned: number; muted: number; new24h: number; active24h: number; posts24h: number; groups: number;
  days: Day[]; ad: { text: string; by: string; uid: string; until: number } | null; notice: Notice | null; config: Config;
  server: { startedAt: number; uptime: number; rss: number; heap: number; node: string; dbSize: number };
}
interface Audit { t: number; by: string; role: string; op: string; target: string; detail: string }
interface Camp { id: string; adv: string; contact: string; cat: string; title: string; sub: string; detail: string; url: string; bg: string; fg: string; slots: string[]; start: number; end: number; price: number; paid: boolean;
  status: 'on' | 'off'; state: 'live' | 'soon' | 'off' | 'ended'; by: string; t: number; views: number; uniq: number; clicks: number; today: [number, number, number]; days: { d: string; v: number; u: number; c: number }[] }
interface CampTotals { booked: number; paid: number; unpaid: number; live: number; count: number }
type Slot = { id: string; group: string; name: string; rate: number; note?: string };
const SLOTS = AD_SLOTS as Slot[];
interface UserDetail { user: UserBrief; partner: string; married: boolean; groups: number; posts: Post[]; reportsAgainst: number; reportList: Report[]; reportsMade: number; save: { t: number; activity?: SavedActivity | null; progress?: SavedProgress | null; wealth?: Wealth; size?: number; day?: number; money?: number; bank?: number; job?: string; home?: string } | null; inbox: number }

const serverUrl = () => process.env.NEXT_PUBLIC_WS_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:3001`;
const imgUrl = (id: string) => (/^[\w-]{1,40}$/.test(id) ? serverUrl().replace(/^ws/, 'http').replace(/\/$/, '') + '/img/' + id + '.jpg' : '');
const TOKEN_KEY = 'td_admin_session';

// ── 小工具 ──
const pad = (n: number) => String(n).padStart(2, '0');
const when = (t: number) => { if (!t) return '—'; const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const ago = (t: number) => { if (!t) return '—'; const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`; };
const left = (t: number) => { const s = Math.max(0, (t - Date.now()) / 1000); return s < 3600 ? `${Math.ceil(s / 60)} min` : s < 86400 ? `${(s / 3600).toFixed(1)} h` : `${(s / 86400).toFixed(1)} d`; };
const dur = (s: number) => (s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${(s / 3600).toFixed(1)} h` : `${(s / 86400).toFixed(1)} d`);
const cad = (n: number) => new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:0}).format(n) + ' CAD';
const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);
const OP: Record<string, string> = { ban: 'Ban', unban: 'Unban', mute: 'Mute', unmute: 'Unmute', rename: 'Reset name', 'notice.user': 'Message player', deluser: 'Delete account', delpost: 'Delete post', delcomment: 'Delete comment', delad: 'Remove billboard ad',
  'poster.link': 'Change poster link', 'camp.save': 'Save ad campaign', 'camp.del': 'Delete ad campaign', 'camp.toggle': 'Pause / resume ad',
  'post.official': 'Official post', 'report.done': 'Handle report', 'report.reopen': 'Reopen report', 'notice.all': 'Server-wide notice', 'notice.del': 'Delete notice', 'config.set': 'Change ops switches', 'words.set': 'Edit banned words', backup: 'Back up data' };
const APP: Record<string, string> = { red: 'Little Orange Book', moments: 'Feed' };

interface Api { call: (op: string, args?: Record<string, unknown>) => Promise<Reply>; say: (text: string, bad?: boolean) => void; owner: boolean; openUser: (id: string) => void; refresh: () => void; /** 每做完一个操作加一，各个列表看到它变了就重新拉 */ tick: number }
const Ctx = createContext<Api | null>(null);
const useApi = () => useContext(Ctx)!;

/** 拉一份数据：参数变了重新拉，也可以隔一阵自动刷新 */
function useLoad<T>(load: () => Promise<Reply>, deps: unknown[], every = 0) {
  const [data, setData] = useState<T | null>(null), [err, setErr] = useState(''), [n, setN] = useState(0);
  const key = JSON.stringify(deps); const fn = useRef(load);
  useEffect(() => { fn.current = load; });
  useEffect(() => {
    let alive = true;
    const run = () => fn.current().then((r) => { if (!alive) return; if (r.ok) { setData(r as unknown as T); setErr(''); } else setErr(r.msg || 'Something went wrong'); });
    run(); const h = every ? setInterval(run, every) : null;
    return () => { alive = false; if (h) clearInterval(h); };
  }, [key, n, every]);
  return { data, err, reload: useCallback(() => setN((x) => x + 1), []) };
}
/** 做一个操作，成了说一声、顺手刷新；不成把原因说出来 */
function useDo() {
  const { call, say, refresh } = useApi();
  return useCallback(async (op: string, args: Record<string, unknown>, done: string, after?: () => void) => {
    const r = await call(op, args); if (r.ok) { say(done); after?.(); refresh(); } else say(r.msg || 'Didn\'t work', true); return r;
  }, [call, say, refresh]);
}

/** 要点两次才生效的按钮（危险操作用，不弹对话框） */
function Sure({ children, onYes, danger = true, disabled = false }: { children: ReactNode; onYes: () => void; danger?: boolean; disabled?: boolean }) {
  const [armed, setArmed] = useState(false); const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  return (
    <button className={'adm-btn' + (danger ? ' danger' : '') + (armed ? ' armed' : '')} disabled={disabled}
      onClick={() => { if (armed) { setArmed(false); if (t.current) clearTimeout(t.current); onYes(); } else { setArmed(true); t.current = setTimeout(() => setArmed(false), 4000); } }}>
      {armed ? 'Click again to confirm' : children}
    </button>
  );
}
function Pager({ total, offset, limit, go }: { total: number; offset: number; limit: number; go: (o: number) => void }) {
  if (total <= limit) return <div className="adm-pager"><span>Total {total} items</span></div>;
  return (
    <div className="adm-pager">
      <button className="adm-btn ghost" disabled={offset <= 0} onClick={() => go(Math.max(0, offset - limit))}>Previous</button>
      <span>Page {Math.floor(offset / limit) + 1} / {Math.ceil(total / limit)} · total {total} items</span>
      <button className="adm-btn ghost" disabled={offset + limit >= total} onClick={() => go(offset + limit)}>Next</button>
    </div>
  );
}
function Tags({ u }: { u: UserBrief | null | undefined }) {
  if (!u) return <span className="adm-tag grey">Deleted</span>;
  return (
    <>
      {u.online && <span className="adm-tag green">Online</span>}
      {u.banned && <span className="adm-tag red">Banned</span>}
      {u.mutedUntil > 0 && <span className="adm-tag amber">Muted · ends in {left(u.mutedUntil)}</span>}
      {u.strikes > 0 && <span className="adm-tag grey">Auto-muted in the past week: {u.strikes} times</span>}
    </>
  );
}
const Empty = ({ children }: { children: ReactNode }) => <div className="adm-empty">{children}</div>;
const Err = ({ text }: { text: string }) => (text ? <div className="adm-err">{text}</div> : null);

// ── 登录 ──
function Overview({ s, goTab }: { s: Stats | null; goTab: (t: Tab) => void }) {
  if (!s) return <Empty>Loading…</Empty>;
  const max = Math.max(1, ...s.days.flatMap((d) => [d.new, d.active, d.posts, d.peak]));
  const cards: [string, number | string, string, Tab?][] = [
    ['Roommates · visits', s.roommates?.visits??0, 'Distinct browser cookies opening the mini-game'],
    ['Roommates · invitations', s.roommates?.hosts??0, 'Invitations created after a solo result'],
    ['Roommates · share intent', s.roommates?.shares??0, 'Host invitations with a share action'],
    ['Roommates · link opens', s.roommates?.opens??0, 'Distinct other browsers per invitation'],
    ['Roommates · pairs', s.roommates?.pairs??0, 'Invitations with a separate guest seat claimed'],
    ['Roommates · passed on', s.roommates?.next??0, 'Guests creating their own follow-on invitation'],
    ['Roommates · next pairs', s.roommates?.nextPairs??0, 'Follow-on invitations accepted by another browser'],
    ['Roommates · 7-day returns', s.roommates?.returns??0, 'Pairs with a later Toronto-day visit within seven days'],
    ['Roommates · furniture votes', s.roommates?.votes??0, 'Pairs picking furniture within seven days'],
    ['Roommates · furnished', s.roommates?.furnished??0, 'Pairs where both roommates picked furniture'],
    ['Invitations accepted', s.meetups?.accepted??0, 'Plans claimed by a second player'],
    ['Plans completed', s.meetups?.completed??0, 'Two players finished their contributions'],
    ['Invited again', s.meetups?.repeat??0, 'Players who invited a previous partner again'],
    ['Day 7 return', s.meetups?.eligible?Math.round(100*s.meetups.returned/s.meetups.eligible)+'%':'—', (s.meetups?.returned??0)+' of '+(s.meetups?.eligible??0)+' eligible first-time meetup players'],
    ['Online now', s.online, 'See players by location', 'presence'], ['Total players', s.users, 'Registered guest accounts'], ['New in 24h', s.new24h, 'New sign-ups'], ['Active in 24h', s.active24h, 'Players who came online'],
    ['Open reports', s.openReports, s.openReports ? 'Click to handle' : 'No backlog', 'reports'], ['New posts in 24h', s.posts24h, `${s.posts} site-wide`, 'posts'], ['Muted', s.muted, 'Lifts automatically', 'users'], ['Banned', s.banned, 'Needs manual unban', 'users'],
  ];
  return (
    <>
      {s.config.maintenance && <div className="adm-banner red">Maintenance mode is on: players can't log in right now. Message:{s.config.maintenanceMsg || 'Server maintenance in progress. Come back in a bit'}</div>}
      {s.config.noNewUsers && <div className="adm-banner amber">New sign-ups are closed: existing players can get in, new ones can't.</div>}
      <div className="adm-cards">
        {cards.map(([name, v, sub, to]) => (
          <button key={name} className={'adm-stat' + (name === 'Open reports' && s.openReports ? ' hot' : '')} onClick={() => to && goTab(to)} disabled={!to}>
            <small>{name}</small><b>{v}</b><span>{sub}</span>
          </button>
        ))}
      </div>
      <div className="adm-grid2">
        <section className="adm-panel">
          <h3>Last 14 days</h3>
          {s.days.length ? (
            <table className="adm-table days">
              <thead><tr><th>Date</th><th>New sign-ups</th><th>Active</th><th>Posts</th><th>Reports</th><th>Peak online</th></tr></thead>
              <tbody>
                {[...s.days].reverse().map((d) => (
                  <tr key={d.d}><td>{d.d.slice(5)}</td>
                    {[d.new, d.active, d.posts, d.reports, d.peak].map((v, i) => <td key={i}><i className="adm-bar" style={{ width: `${Math.round(((v || 0) / max) * 100)}%` }} /><span>{v || 0}</span></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty>No data yet. Daily counts start from when this server version first launched.</Empty>}
          <p className="adm-fine">Days follow Toronto time. Active = accounts that came online that day.</p>
        </section>
        <section className="adm-panel">
          <h3>Server</h3>
          <dl className="adm-dl">
            <dt>Up for</dt><dd>{dur(s.server.uptime)}({when(s.server.startedAt)} start)</dd>
            <dt>Memory</dt><dd>{s.server.rss} MB (data: {s.server.heap} MB)</dd>
            <dt>Database file</dt><dd>{kb(s.server.dbSize)}</dd>
            <dt>Group chats</dt><dd>{s.groups} total</dd>
            <dt>Node</dt><dd>{s.server.node}</dd>
          </dl>
          <h3>City billboard</h3>
          {s.ad ? <p className="adm-quote">"{s.ad.text}"<small>{s.ad.by} booked it; time left: {left(s.ad.until)}</small></p> : <p className="adm-fine">Nobody has booked it right now.</p>}
          <h3>Server-wide notice</h3>
          {s.notice ? <p className="adm-quote">"{s.notice.text}"<small>{s.notice.by} posted it,{left(s.notice.until)} until it expires</small></p> : <p className="adm-fine">No active notice right now.</p>}
        </section>
      </div>
    </>
  );
}

// ── 玩家 ──
function LiveLocations() {
  const { call, tick, openUser } = useApi();
  const { data, err } = useLoad<PresenceSnapshot>(() => call('presence'), [tick], 5000);
  return <><Err text={err} />{data ? <PresenceTable snapshot={data} openUser={openUser} /> : <Empty>Loading locations…</Empty>}</>;
}

function Users() {
  const { call, openUser, tick, owner } = useApi();
  const [draft, setDraft] = useState(''), [q, setQ] = useState(''), [filter, setFilter] = useState('all'), [sort, setSort] = useState('last'), [offset, setOffset] = useState(0);
  useEffect(() => { const h = setTimeout(() => { setQ(draft.trim()); setOffset(0); }, 350); return () => clearTimeout(h); }, [draft]);
  const { data, err } = useLoad<{ total: number; list: UserBrief[] }>(() => call('users', { q, filter, sort, offset, limit: 20 }), [q, filter, sort, offset, tick], 15000);
  return (
    <section className="adm-panel">
      <div className="adm-tools">
        <input className="adm-input" aria-label="Search players" placeholder={owner ? "Search name, email or player ID" : "Search name or player ID"} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <select className="adm-input" value={filter} onChange={(e) => { setFilter(e.target.value); setOffset(0); }}>
          <option value="all">All</option><option value="online">Online</option><option value="reported">Has open reports</option><option value="muted">Muted</option><option value="banned">Banned</option>
        </select>
        <select className="adm-input" value={sort} onChange={(e) => { setSort(e.target.value); setOffset(0); }}><option value="last">Online first, then by last seen</option><option value="created">By sign-up date</option></select>
      </div>
      <Err text={err} />
      {data && (data.list.length ? (
        <div className="adm-player-list">
        {owner && <p className="adm-fine">Select a player for saved goals, task choices, games and room history. Only “Here now” indicates a live location. Recent actions use Toronto time.</p>}
        <table className="adm-table rows">
          <thead><tr><th>Player</th>{owner && <><th>Current or last location</th><th>Latest task event</th><th>Latest game or sport</th></>}<th>Status</th>{owner && <th>Account email</th>}<th>Friends</th><th>Signed up</th><th>Last seen</th></tr></thead>
          <tbody>{data.list.map((u) => (
            <tr key={u.id} onClick={() => openUser(u.id)}>
              <td><button className="adm-linkbtn" onClick={e => { e.stopPropagation(); openUser(u.id); }}>{u.name}</button><small>MapleChat ID · {u.no || '—'}</small><code>ID · {u.id}</code></td>
              {owner && <><td>{u.location ? <><small>{u.location.end === null ? 'Here now' : 'Last recorded · left ' + ago(u.location.end)}</small>{locationLabel(u.location)}<small>{arrival(u.location)}</small><code>{locationId(u.location)}</code></> : <small>{u.online ? 'Awaiting location' : 'Offline · No record'}</small>}</td>
                <td className="adm-recent"><LatestAction event={u.recentTask} /></td><td className="adm-recent"><LatestAction event={u.recentGame} /></td></>}
              <td><Tags u={u} /></td>{owner && <td>{u.email || "—"}</td>}<td>{u.friends}</td><td>{when(u.created)}</td><td>{u.online ? 'now' : ago(u.last)}</td>
            </tr>
          ))}</tbody>
        </table>
        </div>
      ) : <Empty>No players match.</Empty>)}
      {data && <Pager total={data.total} offset={offset} limit={20} go={setOffset} />}
    </section>
  );
}

function ActivityPanel({ id, save, reloadSave }: { id: string; save: UserDetail['save']; reloadSave: () => void }) {
  const { call, tick } = useApi();
  const { data, err, reload } = useLoad<ActivitySnapshot>(() => call('activity', { user: id }), [id, tick], 15000);
  if (err) return <><Err text={err} /><button className="adm-btn" onClick={reload}>Try again</button></>;
  return data ? <PlayerActivity snapshot={data} refresh={() => { reload(); reloadSave(); }} saved={save?.activity} progress={save?.progress} synced={save?.t} /> : <Empty>Loading activity…</Empty>;
}

function UserDrawer({ id, close, showActivity }: { id: string; close: () => void; showActivity: boolean }) {
  const { call, owner, tick } = useApi(); const act = useDo();
  const [activity, setActivity] = useState(showActivity);
  const { data, err, reload } = useLoad<UserDetail>(() => call('user', { user: id }), [id, tick], 20000);
  const [msg, setMsg] = useState(''), [confirmNo, setConfirmNo] = useState('');
  const u = data?.user;
  return (
    <div className="adm-drawer-wrap" onClick={close}>
      <aside className="adm-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="adm-drawer-h"><h2>{u ? u.name : 'Player'}</h2><button className="adm-btn ghost" onClick={close}>Close</button></div>
        <Err text={err} />
        {u && data && (
          <>
            <p className="adm-tagsline"><Tags u={u} /></p>
            <PlayerId label="Player ID" value={u.id} />
            <PlayerId label="MapleChat ID" value={u.no} />
            {owner && <div className="adm-seg adm-player-tabs" role="group" aria-label="Player details">
              <button className={activity ? 'on' : ''} aria-pressed={activity} onClick={() => setActivity(true)}>Activity</button>
              <button className={!activity ? 'on' : ''} aria-pressed={!activity} onClick={() => setActivity(false)}>Profile</button>
            </div>}
            {owner && activity ? <ActivityPanel id={id} save={data.save} reloadSave={reload} /> : <>
            <dl className="adm-dl">
              {owner && <><dt>Verified account email</dt><dd>{u.email || 'No linked email'}</dd></>}
              <dt>Net worth</dt><dd>{data.save?.wealth ? cad(netWorth(data.save.wealth)) : 'No cloud balance yet'}</dd>
              {data.save?.wealth && <><dt>Cash / bank</dt><dd>{cad(data.save.wealth.money)} / {cad(data.save.wealth.bank)}</dd></>}
              <dt>Bio</dt><dd>{u.bio || '(empty)'}</dd>
              <dt>Signed up</dt><dd>{when(u.created)}</dd><dt>Last seen</dt><dd>{u.online ? 'Online now' : `${when(u.last)}(${ago(u.last)})`}</dd>
              <dt>Friends / groups</dt><dd>{u.friends} friends,{data.groups} groups{data.partner ? `,${data.married ? 'married' : 'dating'}:${data.partner}` : ''}</dd>
              <dt>Reports</dt><dd>Reported {data.reportsAgainst} times, has reported others {data.reportsMade} times</dd>
              <dt>Cloud save</dt><dd>{data.save ? (data.save.day ? `Day ${data.save.day}, cash $${data.save.money}, savings $${data.save.bank}, ${JOBS[data.save.job || '']?.name || 'no job'}, lives in ${HOMES[data.save.home || '']?.name || '？'}; synced ${when(data.save.t)}` : `synced ${when(data.save.t)}`) : 'None'}</dd>
            </dl>
            <h3>Actions</h3>
            <div className="adm-actions">
              {u.mutedUntil > 0
                ? <button className="adm-btn" onClick={() => act('unmute', { user: id }, 'Unmuted', reload)}>Unmute</button>
                : [[2, 'Mute 2 hours'], [24, 'Mute 24 hours'], [168, 'Mute 7 days']].map(([h, label]) => <button key={h} className="adm-btn" onClick={() => act('mute', { user: id, hours: h }, `Done: ${label}`, reload)}>{label}</button>)}
              {u.banned
                ? <button className="adm-btn" onClick={() => act('unban', { user: id }, 'Unbanned', reload)}>Unban</button>
                : <Sure onYes={() => act('ban', { user: id }, 'Banned. The player was kicked offline', reload)}>Ban</Sure>}
              <Sure onYes={() => act('rename', { user: id }, 'Name and bio reset to default; the player was told', reload)}>Bad name: reset to default</Sure>
            </div>
            <div className="adm-inline">
              <input className="adm-input" placeholder="Leave this player a message (goes to their text inbox)" value={msg} maxLength={200} onChange={(e) => setMsg(e.target.value)} />
              <button className="adm-btn" disabled={!msg.trim()} onClick={() => act('notice.user', { user: id, text: msg }, u.online ? 'Delivered' : 'They\'re offline; it\'ll arrive next time they\'re on', () => { setMsg(''); reload(); })}>Send</button>
            </div>
            {data.inbox > 0 && <p className="adm-fine">Another {data.inbox} message(s) waiting for them to come online.</p>}

            <h3>Reports against this player</h3>
            {data.reportList.length ? data.reportList.map((r) => (
              <div key={r.id} className="adm-mini"><small>{when(r.t)} · {r.by} reported · {r.status === 'open' ? 'open' : `handled (${r.handledBy}${r.note ? '：' + r.note : ''})`}</small><p><b>{r.reason || 'No reason given'}</b>{r.ref ? ` — ${r.ref}` : ''}</p></div>
            )) : <p className="adm-fine">None.</p>}

            <h3>Recent posts</h3>
            {data.posts.length ? data.posts.map((p) => (
              <div key={p.id} className="adm-mini"><small>{when(p.t)} · {APP[p.app] || p.app}</small><p>{p.text}{p.img ? ' (with image)' : ''}</p>
                <Sure onYes={() => act('delpost', { post: p.id }, 'Deleted', reload)}>Delete</Sure></div>
            )) : <p className="adm-fine">None.</p>}

            {owner && (
              <>
                <h3 className="danger">Delete account</h3>
                <p className="adm-fine">This deletes the player, their posts, private chats, friendships and cloud save for good. Type their MapleChat ID to delete.</p>
                <div className="adm-inline">
                  <input className="adm-input mono" placeholder={`Type ${u.no} to confirm`} value={confirmNo} onChange={(e) => setConfirmNo(e.target.value)} />
                  <Sure disabled={confirmNo !== u.no} onYes={() => act('deluser', { user: id, confirm: confirmNo }, 'Account deleted', close)}>Delete forever</Sure>
                </div>
              </>
            )}
            </>}
          </>
        )}
      </aside>
    </div>
  );
}

// ── 举报 ──
function Reports() {
  const { call, openUser, tick } = useApi(); const act = useDo();
  const [status, setStatus] = useState<'open' | 'done'>('open'), [offset, setOffset] = useState(0), [notes, setNotes] = useState<Record<string, string>>({}), [all, setAll] = useState(true);
  const { data, err, reload } = useLoad<{ total: number; list: Report[] }>(() => call('reports', { status, offset, limit: 20 }), [status, offset, tick], 15000);
  return (
    <section className="adm-panel">
      <div className="adm-tools">
        <div className="adm-seg">{(['open', 'done'] as const).map((s) => <button key={s} className={status === s ? 'on' : ''} onClick={() => { setStatus(s); setOffset(0); }}>{s === 'open' ? 'Open' : 'Handled'}</button>)}</div>
        {status === 'open' && <label className="adm-check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> When marking, also handle other reports on the same player</label>}
      </div>
      <Err text={err} />
      {data && !data.list.length && <Empty>{status === 'open' ? 'No open reports.' : 'No handled reports yet.'}</Empty>}
      {data?.list.map((r) => (
        <article key={r.id} className="adm-report">
          <header>
            <span><b>{r.by}</b> Reports <button className="adm-linkbtn" onClick={() => r.targetState && openUser(r.target)}>{r.targetName || ' (deleted)'}</button></span>
            <small>{when(r.t)} · {ago(r.t)}</small>
          </header>
          <p className="adm-reason"><b>{r.reason || 'No reason given'}</b></p>
          {r.ref && <p className="adm-quote">{r.ref}</p>}
          <p className="adm-tagsline"><Tags u={r.targetState} /></p>
          {r.status === 'open' ? (
            <footer>
              {r.targetState && !r.targetState.mutedUntil && <button className="adm-btn" onClick={() => act('mute', { user: r.target, hours: 2 }, 'Muted for 2 hours', reload)}>Mute 2 hours</button>}
              {r.targetState && !r.targetState.mutedUntil && <button className="adm-btn" onClick={() => act('mute', { user: r.target, hours: 24 }, 'Muted for 24 hours', reload)}>Mute 24 hours</button>}
              {r.targetState && !r.targetState.banned && <Sure onYes={() => act('ban', { user: r.target }, 'Banned', reload)}>Ban</Sure>}
              <input className="adm-input grow" placeholder="Note (optional), e.g. &quot;warned&quot;, &quot;no evidence&quot;" maxLength={100} value={notes[r.id] || ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
              <button className="adm-btn primary" onClick={() => act('report.done', { id: r.id, note: notes[r.id] || '', all }, 'Marked as handled', reload)}>Mark handled</button>
            </footer>
          ) : (
            <footer><small>{r.handledBy} · {when(r.handledAt)} Actions{r.note ? `:${r.note}` : ''}</small><button className="adm-btn ghost" onClick={() => act('report.reopen', { id: r.id }, 'Reopened', reload)}>Reopen</button></footer>
          )}
        </article>
      ))}
      {data && <Pager total={data.total} offset={offset} limit={20} go={setOffset} />}
    </section>
  );
}

// ── 内容 ──
function Posts() {
  const { call, owner, openUser, tick } = useApi(); const act = useDo();
  const [draft, setDraft] = useState(''), [q, setQ] = useState(''), [app, setApp] = useState('all'), [offset, setOffset] = useState(0), [open, setOpen] = useState('');
  useEffect(() => { const h = setTimeout(() => { setQ(draft.trim()); setOffset(0); }, 350); return () => clearTimeout(h); }, [draft]);
  const { data, err, reload } = useLoad<{ total: number; list: Post[] }>(() => call('posts', { q, app, offset, limit: 20 }), [q, app, offset, tick], 20000);
  const cm = useLoad<{ commentList: Cmt[] }>(() => (open ? call('post', { post: open }) : Promise.resolve({ ok: true, commentList: [] })), [open]);
  const [form, setForm] = useState({ app: 'red', name: '', tag: '', text: '' });
  return (
    <>
      {owner && (
        <section className="adm-panel">
          <h3>Publish an official post</h3>
          <div className="adm-tools">
            <select className="adm-input" value={form.app} onChange={(e) => setForm({ ...form, app: e.target.value })}><option value="red">Little Orange Book (visible to all)</option><option value="moments">Feed (visible to all)</option></select>
            <input className="adm-input" placeholder="Byline (blank = &quot;Toronto Days Official&quot;)" maxLength={12} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className="adm-input" placeholder="Topic (optional)" maxLength={16} value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} />
          </div>
          <textarea className="adm-input area" placeholder="Content, up to 280 characters" maxLength={280} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
          <div className="adm-actions"><button className="adm-btn primary" disabled={!form.text.trim()} onClick={() => act('post.official', form, 'Published', () => { setForm({ ...form, text: '' }); reload(); })}>Publish</button><span className="adm-fine">{[...form.text].length} / 280</span></div>
        </section>
      )}
      <section className="adm-panel">
        <div className="adm-tools">
          <input className="adm-input" placeholder="Search content or author" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className="adm-seg">{[['all', 'All'], ['red', 'Little Orange Book'], ['moments', 'Feed'], ['official', 'Official']].map(([k, label]) => <button key={k} className={app === k ? 'on' : ''} onClick={() => { setApp(k); setOffset(0); }}>{label}</button>)}</div>
        </div>
        <Err text={err} />
        {data && !data.list.length && <Empty>No posts match.</Empty>}
        {data?.list.map((p) => (
          <article key={p.id} className="adm-post">
            {p.img && <img src={imgUrl(p.img)} alt="Post image" loading="lazy" />}
            <div>
              <header>
                <span>{p.official ? <b>{p.name}</b> : <button className="adm-linkbtn" onClick={() => openUser(p.uid)}>{p.name}</button>} · {APP[p.app] || p.app}{p.official && <span className="adm-tag blue">Official</span>}{p.tag && <span className="adm-tag grey">#{p.tag}</span>}</span>
                <small>{when(p.t)}</small>
              </header>
              <p>{p.text}</p>
              <footer>
                <small>{p.likes} likes · {p.comments} comments</small>
                {p.comments > 0 && <button className="adm-btn ghost" onClick={() => setOpen(open === p.id ? '' : p.id)}>{open === p.id ? 'Hide comments' : 'View comments'}</button>}
                <Sure onYes={() => act('delpost', { post: p.id }, 'Deleted', reload)}>Delete</Sure>
              </footer>
              {open === p.id && (cm.data?.commentList || []).map((c) => (
                <div key={c.i + ':' + c.t} className="adm-mini"><small>{when(c.t)} · {c.name}</small><p>{c.text}</p><Sure onYes={() => act('delcomment', { post: p.id, i: c.i, at: c.t }, 'Comment deleted', () => { cm.reload(); reload(); })}>Delete comment</Sure></div>
              ))}
            </div>
          </article>
        ))}
        {data && <Pager total={data.total} offset={offset} limit={20} go={setOffset} />}
      </section>
    </>
  );
}

// ── 公告与大屏 ──
function Notices({ s }: { s: Stats | null }) {
  const { call, owner } = useApi(); const act = useDo();
  const { data, err, reload } = useLoad<{ list: Notice[]; active: string }>(() => call('notices'), [], 20000);
  const [text, setText] = useState(''), [hours, setHours] = useState(72);
  return (
    <>
      <section className="adm-panel">
        <h3>City billboard</h3>
        {s?.ad ? (
          <div className="adm-actions"><p className="adm-quote grow">"{s.ad.text}"<small>{s.ad.by} booked it; time left: {left(s.ad.until)}</small></p><Sure onYes={() => act('delad', {}, 'Removed', reload)}>Remove this ad</Sure></div>
        ) : <p className="adm-fine">Nobody has booked the billboard right now. Player ads pass a text check before they go up; if you spot an unsuitable one, remove it here.</p>}
      </section>
      <section className="adm-panel">
        <h3>Server-wide notice</h3>
        {owner ? (
          <>
            <textarea className="adm-input area" placeholder="Notice text, up to 200 characters. Players online get a pop-up and a text right away; players who come online later, while it's still valid, get it too." maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="adm-actions">
              <select className="adm-input" value={hours} onChange={(e) => setHours(+e.target.value)}><option value={2}>Lasts 2 hours</option><option value={24}>Lasts 1 day</option><option value={72}>Lasts 3 days</option><option value={168}>Lasts 7 days</option></select>
              <Sure danger={false} disabled={!text.trim()} onYes={() => act('notice.all', { text, hours }, 'Notice sent', () => { setText(''); reload(); })}>Send to everyone</Sure>
              <span className="adm-fine">{[...text].length} / 200</span>
            </div>
          </>
        ) : <p className="adm-fine">Only the owner can send server-wide notices.</p>}
        <Err text={err} />
        {data && !data.list.length && <Empty>No notices sent yet.</Empty>}
        {data?.list.map((n) => (
          <div key={n.id} className="adm-mini">
            <small>{when(n.t)} · {n.by} · {n.until > Date.now() ? (data.active === n.id ? 'Active, ' : '') + `expires in ${left(n.until)}` : 'expired'}</small>
            <p>{n.text}</p>
            {owner && <Sure onYes={() => act('notice.del', { id: n.id }, 'Deleted (it stays with players who already got it)', reload)}>Delete</Sure>}
          </div>
        ))}
      </section>
    </>
  );
}

// ── 广告：能卖钱的广告位、每一条投放、收了多少钱 ──
const dayStr = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayMs = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1).getTime(); };
const yuan = (n: number) => new Intl.NumberFormat('en-CA', {style:'currency', currency:'CAD'}).format(n);
const STATE: Record<Camp['state'], [string, string]> = { live: ['Live', 'green'], soon: ['Not started', 'blue'], off: ['Paused', 'amber'], ended: ['Ended', 'grey'] };
interface CampForm { id: string; adv: string; contact: string; cat: string; title: string; sub: string; detail: string; url: string; bg: string; fg: string; slots: string[]; from: string; to: string; price: string; paid: boolean; status: 'on' | 'off' }
const blankForm = (): CampForm => ({ id: '', adv: '', contact: '', cat: AD_CATS[0], title: '', sub: '', detail: '', url: '', bg: '#e60012', fg: '#ffffff', slots: [], from: dayStr(Date.now()), to: dayStr(Date.now() + 6 * 86400e3), price: '', paid: false, status: 'on' });

function PosterLinks({ links }: {links: Record<string,string>}) {
  const act = useDo();
  const { refresh } = useApi();
  const [draft,setDraft] = useState<Record<string,string>>({});
  return <section className="adm-panel"><h3>City poster rotation</h3>
    <p className="adm-fine">These three posters appear in the game. Leave an override blank to use the scheduled offer.</p>
    <div className="adm-posters">{POSTERS.map((entry,i) => {
      const p = posterAt(i), saved = links[p.id] || '', url = draft[p.id] ?? saved;
      return <form key={entry.id} onSubmit={e=>{e.preventDefault();act('poster.link',{id:p.id,url},'Poster link saved',()=>{setDraft(prev=>{const next={...prev};delete next[p.id];return next;});refresh();});}}>
        <img src={p.image} alt={p.title}/><b>{p.brand}</b><a href={saved || p.link.url} target="_blank" rel="noopener noreferrer">Open current offer ↗</a>
        <label>Destination override<input className="adm-input" type="url" maxLength={500} value={url} placeholder={p.link.url} onChange={e=>setDraft({...draft,[p.id]:e.target.value})}/></label>
        <button className="adm-btn" disabled={url===saved}>Save link</button>
      </form>;
    })}</div></section>;
}

function Ads({ s }: { s: Stats | null }) {
  const { call, tick } = useApi(); const act = useDo();
  const { data, err, reload } = useLoad<{ list: Camp[]; totals: CampTotals; contact: string }>(() => call('camps'), [tick], 15000);
  const [form, setForm] = useState<CampForm | null>(null), [contact, setContact] = useState<string | null>(null);
  const f = form, up = (p: Partial<CampForm>) => setForm((x) => (x ? { ...x, ...p } : x));
  const days = f ? Math.max(0, Math.round((dayMs(f.to) - dayMs(f.from)) / 86400e3) + 1) : 0;
  const guide = f ? f.slots.reduce((n, id) => n + (SLOTS.find((x) => x.id === id)?.rate || 0), 0) * days : 0;
  const groups = useMemo(() => [...new Set(SLOTS.map((x) => x.group))], []);
  const save = () => { if (!f) return; void act('camp.save', { camp: { id: f.id || undefined, adv: f.adv, contact: f.contact, cat: f.cat, title: f.title, sub: f.sub, detail: f.detail, url: f.url.trim(), bg: f.bg, fg: f.fg, slots: f.slots, start: dayMs(f.from), end: dayMs(f.to) + 86400e3, price: Number(f.price || 0), paid: f.paid, status: f.status } }, f.id ? 'Saved' : 'Created. It starts showing in the game right away', () => { setForm(null); reload(); }); };
  const editOf = (c: Camp): CampForm => ({ id: c.id, adv: c.adv, contact: c.contact, cat: c.cat, title: c.title, sub: c.sub, detail: c.detail, url: c.url, bg: c.bg, fg: c.fg, slots: c.slots, from: dayStr(c.start), to: dayStr(c.end - 1), price: String(c.price), paid: c.paid, status: c.status });
  const resave = (c: Camp, patch: Partial<Camp>, done: string) => act('camp.save', { camp: { ...c, ...patch } }, done, reload);
  const t = data?.totals, contactText = contact ?? data?.contact ?? '';
  return (
    <>
      <div className="adm-cards">
        {([['Contracts total', t ? yuan(t.booked) : '—', `${t?.count ?? 0} campaigns`], ['Received', t ? yuan(t.paid) : '—', 'Marked "paid"'], ['Outstanding', t ? yuan(t.unpaid) : '—', 'Remember to follow up'], ['Live now', t ? t.live : '—', 'Visible in the game now']] as [string, string | number, string][])
          .map(([name, v, sub]) => <div key={name} className={'adm-stat' + (name === 'Outstanding' && t && t.unpaid > 0 ? ' hot' : '')}><small>{name}</small><b>{v}</b><span>{sub}</span></div>)}
      </div>
      <PosterLinks links={s?.config.posterLinks || {}} />
      <section className="adm-panel">
        <h3>How selling works</h3>
        <p className="adm-fine">This page manages<b>ads that businesses pay real money for</b>: you agree on a price with the business, get paid, then create a campaign below and pick its ad slots and dates. It shows in the game right away. No money goes through this system: how you collect is between you and the business, and this page only keeps the books (contract amount, paid or not). Players booking the "City billboard" with game money is a separate thing and isn't handled here.</p>
        <p className="adm-fine">Every paid ad is automatically labelled "Ad" in the game. Impression counts are only a rough guide (guest accounts are free to create, so the numbers can be inflated), so sell by the day, not by impressions. Medical, drugs, supplements, financial products, tobacco and alcohol have their own legal requirements; they aren't in the categories below, so ask legal before taking any.</p>
        <div className="adm-inline">
          <input className="adm-input grow" maxLength={40} placeholder="Contact line on empty billboards, e.g. Advertise here: add MapleChat ID 12345678 (max 40 characters)" value={contactText} onChange={(e) => setContact(e.target.value)} />
          <button className="adm-btn" disabled={contact === null || contact === (data?.contact ?? '')} onClick={() => act('config.set', { patch: { adContact: contactText } }, 'Ad-space contact line updated', () => { setContact(null); reload(); })}>Save contact line</button>
        </div>
        <p className="adm-fine">Signs on the city map with no ad show "Ad space for rent" and this line; players can tap one for the full details.{s?.config.adOff ? '(Player billboard booking is turned off right now; that doesn\'t affect this page.)' : ''}</p>
      </section>

      <section className="adm-panel">
        <div className="adm-actions"><h3 className="grow">{f ? (f.id ? 'Edit this campaign' : 'New campaign') : 'Campaigns'}</h3>{!f && <button className="adm-btn primary" onClick={() => setForm(blankForm())}>New campaign</button>}</div>
        {f && (
          <div className="adm-form">
            <div className="adm-tools">
              <input className="adm-input" placeholder="Advertiser name (shown on the ad), up to 20 characters" maxLength={20} value={f.adv} onChange={(e) => up({ adv: e.target.value })} />
              <select className="adm-input" value={f.cat} onChange={(e) => up({ cat: e.target.value })}>{(AD_CATS as string[]).map((c) => <option key={c}>{c}</option>)}</select>
              <input className="adm-input" placeholder="Contact and notes (admin only)" maxLength={60} value={f.contact} onChange={(e) => up({ contact: e.target.value })} />
            </div>
            <div className="adm-tools">
              <input className="adm-input" placeholder="Billboard headline, up to 14 characters" maxLength={14} value={f.title} onChange={(e) => up({ title: e.target.value })} />
              <input className="adm-input" placeholder="Small line below, up to 24 characters (optional)" maxLength={24} value={f.sub} onChange={(e) => up({ sub: e.target.value })} />
            </div>
            <textarea className="adm-input area" placeholder="Details players see when they open the ad, up to 300 characters (optional): address, hours, how to use the offer…" maxLength={300} value={f.detail} onChange={(e) => up({ detail: e.target.value })} />
            <div className="adm-tools">
              <input className="adm-input" placeholder="URL (optional, must start with https://)" maxLength={200} value={f.url} onChange={(e) => up({ url: e.target.value })} />
              <label className="adm-check">Background <input type="color" value={f.bg} onChange={(e) => up({ bg: e.target.value })} /></label>
              <label className="adm-check">Text colour <input type="color" value={f.fg} onChange={(e) => up({ fg: e.target.value })} /></label>
            </div>
            <div className="adm-preview" style={{ background: f.bg, color: f.fg }}><b>{f.title || 'Billboard headline'}</b>{f.sub && <span>{f.sub}</span>}<i><em>{f.adv || 'Advertiser'}</em><em>Ad</em></i></div>

            <h3>Which ad slots</h3>
            {groups.map((g) => { const ids = SLOTS.filter((x) => x.group === g).map((x) => x.id), all = ids.every((id) => f.slots.includes(id));
              return (
                <div key={g} className="adm-slots">
                  <b>{g}</b>{ids.length > 3 && <button className="adm-btn ghost" onClick={() => up({ slots: all ? f.slots.filter((id) => !ids.includes(id)) : [...new Set([...f.slots, ...ids])] })}>{all ? 'Select none' : 'Select all'}</button>}
                  <div>{SLOTS.filter((x) => x.group === g).map((x) => (
                    <label key={x.id} className="adm-check" title={x.note || ''}><input type="checkbox" checked={f.slots.includes(x.id)} onChange={(e) => up({ slots: e.target.checked ? [...f.slots, x.id] : f.slots.filter((id) => id !== x.id) })} /> {x.name}<small>Guide \${x.rate}/day</small></label>
                  ))}</div>
                </div>
              ); })}

            <h3>Duration and price</h3>
            <div className="adm-tools">
              <label className="adm-check">From <input className="adm-input" type="date" value={f.from} onChange={(e) => up({ from: e.target.value })} /></label>
              <label className="adm-check">to <input className="adm-input" type="date" value={f.to} onChange={(e) => up({ to: e.target.value })} />(inclusive)</label>
              <label className="adm-check">Contract price $ <input className="adm-input" type="number" min={0} step={1} placeholder="0" value={f.price} onChange={(e) => up({ price: e.target.value })} /></label>
              <label className="adm-check"><input type="checkbox" checked={f.paid} onChange={(e) => up({ paid: e.target.checked })} /> Payment received</label>
              <label className="adm-check"><input type="checkbox" checked={f.status === 'off'} onChange={(e) => up({ status: e.target.checked ? 'off' : 'on' })} /> Don't run yet (keep as draft)</label>
            </div>
            <p className="adm-fine">{days > 0 ? `${days} days in total, ${f.slots.length} ad slots selected. At guide prices that's ${yuan(guide)} (guide prices are rough; what you actually charge is up to you).` : 'The end date can\'t be before the start date.'}</p>
            <div className="adm-actions">
              <button className="adm-btn primary" disabled={!f.adv.trim() || !f.title.trim() || !f.slots.length || days <= 0} onClick={save}>{f.id ? 'Save changes' : 'Save and start running'}</button>
              <button className="adm-btn ghost" onClick={() => setForm(null)}>Cancel</button>
            </div>
          </div>
        )}
        <Err text={err} />
        {data && !data.list.length && !f && <Empty>No campaigns yet. Once you land your first client, click "New campaign".</Empty>}
        {data?.list.map((c) => (
          <article key={c.id} className="adm-camp">
            <div className="adm-chip" style={{ background: c.bg, color: c.fg }}><b>{c.title}</b>{c.sub && <span>{c.sub}</span>}</div>
            <div className="adm-camp-b">
              <header>
                <span><b>{c.adv}</b><span className={'adm-tag ' + STATE[c.state][1]}>{STATE[c.state][0]}</span><span className="adm-tag grey">{c.cat}</span><span className={'adm-tag ' + (c.paid ? 'green' : 'red')}>{yuan(c.price)} · {c.paid ? 'paid' : 'unpaid'}</span></span>
                <small>{dayStr(c.start)} to {dayStr(c.end - 1)}{c.state === 'live' ? `, ${left(c.end)} left` : ''}</small>
              </header>
              <p className="adm-fine">Ad slots:{c.slots.map((id) => SLOTS.find((x) => x.id === id)?.name || id).join('、')}</p>
              {c.contact && <p className="adm-fine">Contact:{c.contact}</p>}
              <p className="adm-nums"><span>Impressions <b>{c.views}</b></span><span>Viewers <b>{c.uniq}</b></span><span>Opens <b>{c.clicks}</b></span><small>Today {c.today[0]} / {c.today[1]} / {c.today[2]}</small></p>
              {c.days.length > 1 && <div className="adm-spark" title="Daily impressions, last 14 days">{c.days.map((d) => <i key={d.d} title={`${d.d}: ${d.v} impressions, ${d.u} viewers, ${d.c} opens`} style={{ height: `${Math.max(6, Math.round((d.v / Math.max(1, ...c.days.map((x) => x.v))) * 100))}%` }} />)}</div>}
              <footer>
                <button className="adm-btn" onClick={() => { setForm(editOf(c)); document.querySelector('.adm')?.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                {c.state !== 'ended' && <button className="adm-btn" onClick={() => act('camp.toggle', { id: c.id, on: c.status === 'off' }, c.status === 'off' ? 'Campaign resumed' : 'Paused. Removed from the game right away', reload)}>{c.status === 'off' ? 'Resume' : 'Pause'}</button>}
                <button className="adm-btn" onClick={() => resave(c, { paid: !c.paid }, c.paid ? 'Changed to unpaid' : 'Marked as paid')}>{c.paid ? 'Mark unpaid' : 'Mark paid'}</button>
                <Sure onYes={() => act('camp.del', { id: c.id }, 'Deleted (stats deleted too)', reload)}>Delete</Sure>
              </footer>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}

// ── 敏感词 ──
function Words() {
  const { call } = useApi(); const act = useDo();
  const { data, err, reload } = useLoad<{ words: string[] }>(() => call('words'), []);
  const [text, setText] = useState<string | null>(null);
  const value = text ?? (data ? data.words.join('\n') : '');
  const list = value.split(/\n/).map((w) => w.trim()).filter(Boolean);
  return (
    <section className="adm-panel">
      <h3>Custom banned words</h3>
      <p className="adm-fine">One per line, up to 500, each up to 20 characters. Takes effect on save: names, shouts, chat rooms, posts and comments containing these words won't send (spaces or dots in between are caught too). The program also has a fixed base list (gambling, drugs, fake IDs, click-farming and the like) that can't be seen or changed here. For a public launch you'll also need a professional content moderation service; a word list alone isn't enough.</p>
      <Err text={err} />
      <textarea className="adm-input area tall" value={value} onChange={(e) => setText(e.target.value)} placeholder={'e.g.\nrank boosting\nsome spammy ad slogan'} />
      <div className="adm-actions"><button className="adm-btn primary" disabled={!data} onClick={() => act('words.set', { list }, `Saved ${Math.min(500, new Set(list).size)} words`, () => { setText(null); reload(); })}>Save</button><span className="adm-fine">Currently {list.length} lines</span></div>
    </section>
  );
}

// ── 设置 ──
function Settings({ s, signedOut }: { s: Stats | null; signedOut: () => void }) {
  const { call } = useApi(); const act = useDo();
  const bk = useLoad<{ list: { file: string; size: number }[] }>(() => call('backups'), []);
  const [msg, setMsg] = useState<string | null>(null), [kick, setKick] = useState(true);
  if (!s) return <Empty>Loading…</Empty>;
  const c = s.config, text = msg ?? c.maintenanceMsg;
  const sw = (label: string, sub: string, on: boolean, patch: Partial<Config>, extra?: Record<string, unknown>) => (
    <div className="adm-switch">
      <div><b>{label}</b><small>{sub}</small></div>
      <span className={'adm-tag ' + (on ? 'red' : 'green')}>{on ? 'On' : 'Off'}</span>
      <Sure danger={!on} onYes={() => act('config.set', { patch, ...extra }, 'Saved')}>{on ? 'Close' : 'Turn on'}</Sure>
    </div>
  );
  return (
    <>
      <ChangePassword call={call} signedOut={signedOut} />
      <section className="adm-panel">
        <h3>Ops switches</h3>
        {sw('Maintenance mode', 'When on, players can\'t log in; the admin still works.', c.maintenance, { maintenance: !c.maintenance, maintenanceMsg: text }, { kick: !c.maintenance && kick })}
        <div className="adm-inline">
          <input className="adm-input grow" placeholder="Message players see during maintenance (blank = &quot;Server maintenance in progress. Come back in a bit&quot;)" maxLength={80} value={text} onChange={(e) => setMsg(e.target.value)} />
          <label className="adm-check"><input type="checkbox" checked={kick} onChange={(e) => setKick(e.target.checked)} /> Kick online players when turning on</label>
        </div>
        {sw('Close new sign-ups', 'Existing players get in as usual, new ones can\'t. Use it when someone is mass-creating accounts.', c.noNewUsers, { noNewUsers: !c.noNewUsers })}
        {sw('Close billboard booking', 'Players can no longer book the city billboard. Ads already up aren\'t affected; to remove one, go to "Notices & Billboard".', c.adOff, { adOff: !c.adOff })}
      </section>
      <section className="adm-panel">
        <h3>Data backup</h3>
        <p className="adm-fine">The server backs itself up every day into the backups folder of the data directory and keeps the latest 10. Backups contain every player's profile and chat history, so they stay on the server; there is no download here.</p>
        <div className="adm-actions"><button className="adm-btn" onClick={() => act('backup', {}, 'Backup done', bk.reload)}>Back up now</button></div>
        <Err text={bk.err} />
        {bk.data?.list.length ? <table className="adm-table"><tbody>{bk.data.list.map((b) => <tr key={b.file}><td className="mono">{b.file}</td><td>{kb(b.size)}</td></tr>)}</tbody></table> : <p className="adm-fine">No backups yet.</p>}
      </section>
      <section className="adm-panel">
        <h3>Who can get into the admin</h3>
        <p className="adm-fine">The owner manages access and game settings. Moderators use their own passwords and cannot change the owner password or see private activity history.</p>
      </section>
    </>
  );
}

// ── 操作日志 ──
function AuditLog() {
  const { call } = useApi(); const [offset, setOffset] = useState(0);
  const { data, err } = useLoad<{ total: number; list: Audit[] }>(() => call('audit', { offset, limit: 50 }), [offset], 20000);
  return (
    <section className="adm-panel">
      <p className="adm-fine">Every action that changes data is logged here: who, when and what. Read-only: entries can't be edited or deleted, and the latest 3000 are kept.</p>
      <Err text={err} />
      {data && (data.list.length ? (
        <table className="adm-table">
          <thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
          <tbody>{data.list.map((a, i) => <tr key={a.t + ':' + i}><td>{when(a.t)}</td><td>{a.by}<span className="adm-tag grey">{a.role === 'owner' ? 'Owner' : 'Moderator'}</span></td><td>{OP[a.op] || a.op}</td><td className="mono">{a.target}</td><td>{a.detail}</td></tr>)}</tbody>
        </table>
      ) : <Empty>No audit records yet.</Empty>)}
      {data && <Pager total={data.total} offset={offset} limit={50} go={setOffset} />}
    </section>
  );
}

// ── 外壳 ──
type Tab = 'overview' | 'presence' | 'users' | 'reports' | 'posts' | 'notices' | 'ads' | 'words' | 'settings' | 'audit';
const TABS: [Tab, string, boolean][] = [['overview', 'Overview', false], ['presence', 'Live locations', false], ['users', 'Players', false], ['reports', 'Reports', false], ['posts', 'Content', false], ['notices', 'Notices & Billboard', false], ['ads', 'Billboards & campaigns', true], ['words', 'Banned words', true], ['settings', 'Settings', true], ['audit', 'Audit log', false]];

function Shell({ link, me, conn, logout }: { link: Link; me: { name: string; role: string }; conn: 'on' | 'off'; logout: (message?: string) => void }) {
  const [tab, setTab] = useState<Tab>('overview'), [userId, setUserId] = useState(''), [tick, setTick] = useState(0);
  const [toasts, setToasts] = useState<{ id: number; text: string; bad: boolean }[]>([]); const seq = useRef(0);
  const say = useCallback((text: string, bad = false) => { const id = ++seq.current; setToasts((l) => [...l.slice(-3), { id, text, bad }]); setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), 3600); }, []);
  const call = useCallback((op: string, args?: Record<string, unknown>) => link.call(op, args), [link]);
  const refresh = useCallback(() => setTick((x) => x + 1), []);
  const api = useMemo<Api>(() => ({ call, say, owner: me.role === 'owner', openUser: setUserId, refresh, tick }), [call, say, me.role, refresh, tick]);
  const stats = useLoad<Stats>(() => call('stats'), [tick], 10000);
  const s = stats.data;
  return (
    <Ctx.Provider value={api}>
      <div className="adm-shell">
        <nav className="adm-side">
          <div className="adm-brand">Toronto Days<small>Admin</small></div>
          {TABS.filter(([, , ownerOnly]) => !ownerOnly || api.owner).map(([k, label]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}{k === 'reports' && s && s.openReports > 0 && <i>{s.openReports}</i>}</button>
          ))}
          <div className="adm-who">
            <span className={'adm-dot ' + conn} /> {conn === 'on' ? 'Connected to server' : 'Connection lost, reconnecting'}
            <b>{me.name}</b><small>{me.role === 'owner' ? 'Owner' : 'Moderator'}</small>
            <button className="adm-btn ghost" onClick={() => logout()}>Log out</button>
          </div>
        </nav>
        {/* 不用 <main>：游戏的全局样式把 main 设成了铺满整屏的固定层 */}
        <div className="adm-main">
          <h1>{TABS.find(([k]) => k === tab)?.[1]}</h1>
          <Err text={stats.err} />
          {tab === 'overview' && <Overview s={s} goTab={setTab} />}
          {tab === 'presence' && <LiveLocations />}
          {tab === 'users' && <Users />}
          {tab === 'reports' && <Reports />}
          {tab === 'posts' && <Posts />}
          {tab === 'notices' && <Notices s={s} />}
          {tab === 'ads' && api.owner && <Ads s={s} />}
          {tab === 'words' && api.owner && <Words />}
          {tab === 'settings' && api.owner && <Settings s={s} signedOut={() => logout("Password changed. Sign in with your new password.")} />}
          {tab === 'audit' && <AuditLog />}
        </div>
        {userId && <UserDrawer key={userId} id={userId} showActivity={tab === 'users' || tab === 'presence'} close={() => setUserId('')} />}
        <div className="adm-toasts">{toasts.map((t) => <div key={t.id} className={t.bad ? 'bad' : ''}>{t.text}</div>)}</div>
      </div>
    </Ctx.Provider>
  );
}

export default function AdminApp() {
  const [link, setLink] = useState<Link | null>(null), [me, setMe] = useState<{ name: string; role: string } | null>(null), [conn, setConn] = useState<'on' | 'off'>('off'), [hint, setHint] = useState('');
  const cur = useRef<Link | null>(null);
  const logout = useCallback((why = '') => {
    const previous = cur.current;
    cur.current = null;
    setLink(null); setMe(null); setHint(why);
    try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ }
    if (previous && !why) void previous.call('session.close', {}, 1800).finally(() => previous.close());
    else previous?.close();
  }, []);
  const login = useCallback(async (token: string, remember: boolean, restore = false): Promise<string> => {
    cur.current?.close();
    const l = new Link(serverUrl(), token, state => { if (cur.current === l) setConn(state); },
      () => { if (cur.current === l) logout('Your session ended. Sign in again.'); });
    cur.current = l;
    const r = await l.call(restore ? 'whoami' : 'session.open', {}, 5000);
    if (cur.current !== l) return '';
    const session = restore ? token : r.session;
    if (!r.ok || typeof r.name !== 'string' || typeof session !== 'string' || !session.startsWith('td-session.')) {
      cur.current = null; l.close();
      try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ }
      return restore ? 'Your session ended. Sign in again.' : 'Could not sign in. Check your password and connection, or try again later.';
    }
    try {
      if (remember) sessionStorage.setItem(TOKEN_KEY, session);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch { /* storage unavailable */ }
    setHint(''); setMe({ name: r.name, role: String(r.role) }); setLink(l); return '';
  }, [logout]);
  useEffect(() => {
    let token = '';
    try {
      sessionStorage.removeItem('szadmin_token');
      token = sessionStorage.getItem(TOKEN_KEY) || '';
    } catch { /* storage unavailable */ }
    if (token.startsWith('td-session.')) void login(token, true, true).then(message => { if (message) setHint(message); });
    return () => { cur.current?.close(); cur.current = null; };
  }, [login]);
  return <div className="adm">{link && me ? <Shell link={link} me={me} conn={conn} logout={logout} /> : <Login onLogin={login} hint={hint} />}</div>;
}

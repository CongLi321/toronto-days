'use client';
import { useEffect, useMemo, useState } from 'react';
import { BRAG_TAG, bragLike } from '../brag';
import { act, imgUrl, openPromo, sawPromo, send, useNet, usePromo, type Post, type Promo } from '../net';
import { messageResident } from './Phone';
import { residentPosts, type ResidentPost } from '../residentLife';
import { shot } from '../shot';
import { toast } from '../store';
import { Avatar, Empty, Head, ago } from './ui';

/* 最后那个「喜报」是玩家自己报的喜事（买房、提车、移民……，brag.ts）：小橙书里多一个能点的话题，报喜那一条发出来的帖就带着它 */
const TAGS = ['Money', 'Renting', 'Food & Drink', 'Commute', 'Pitfalls', 'Weekend', 'Rants', BRAG_TAG];
/** How a topic reads on screen. The stored tag is unchanged (posts already on the server carry it); only the label is a hashtag people here would use */
const TAG_LABEL: Record<string, string> = { Pitfalls: 'PSA', 'Food & Drink': 'TorontoEats', Commute: 'TTC', Renting: 'RentTO' };
const hashOf = (tag: string) => '#' + (TAG_LABEL[tag] || tag).replace(/[^\p{L}\p{N}]+/gu, '');

export function Card({ p, mine }: { p: Post; mine: boolean }) {
  const [open, setOpen] = useState(false); const [text, setText] = useState('');
  const comment = () => { if (text.trim() && act({ t: 'feed.comment', id: p.id, text })) setText(''); };
  return (
    <div className="post">
      <div className="post-h">
        <Avatar id={p.uid} name={p.name} size={34} />
        <div><b>{p.name}{p.official && <em className="badge verified">✓ Local</em>}</b><small>{ago(p.t)}</small></div>
        {mine && <button className="link" onClick={() => act({ t: 'feed.delete', id: p.id })}>Delete</button>}
        {!mine && !p.official && <button className="link" onClick={() => act({ t: 'report', id: p.uid, reason: 'Post content', ref: p.text.slice(0, 80) })}>Report</button>}
      </div>
      <p>{p.text}{p.tag && <span className="hash"> {hashOf(p.tag)}</span>}</p>
      {p.img && <img className="post-img" src={imgUrl(p.img)} alt="Game photo taken by a player" loading="lazy" />}
      <div className="post-a">
        <button className={p.liked ? 'on' : ''} onClick={() => act({ t: 'feed.like', id: p.id })}>{p.tag === BRAG_TAG ? bragLike(p.likes) : <>{p.liked ? '♥' : '♡'} {p.likes || 'Like'}</>}</button>{/* On a good-news post a like is a "congrats": 「👏 Congrats 3」 */}
        <button onClick={() => setOpen(!open)}>💬 {p.comments.length || 'Reply'}</button>
      </div>
      {open && (
        <div className="cmts">
          {p.comments.map((c, i) => <div key={i}><b>{c.name}</b> {c.text}</div>)}
          <div className="cmt-in"><input value={text} maxLength={200} placeholder="Post your reply…" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) comment(); }} /><button onClick={comment}>Reply</button></div>
        </div>
      )}
    </div>
  );
}

/** A resident's post (residentLife.ts): it looks like any player's post. A like is kept on this device only (there is no server post behind it);
    "Reply" opens a chat with them, which is where residents talk back */
function ResidentCard({ p }: { p: ResidentPost }) {
  const [liked, setLiked] = useState(false);
  return (
    <div className="post">
      <div className="post-h">
        <Avatar id={p.uid} name={p.name} size={34} />
        <div><b>{p.name}</b><small>{ago(p.t)}</small></div>
      </div>
      <p>{p.text}{p.tag && <span className="hash"> {hashOf(p.tag)}</span>}</p>
      <div className="post-a">
        <button className={liked ? 'on' : ''} onClick={() => setLiked(!liked)}>{p.tag === BRAG_TAG ? bragLike(p.likes + (liked ? 1 : 0)) : <>{liked ? '♥' : '♡'} {p.likes + (liked ? 1 : 0) || 'Like'}</>}</button>
        <button onClick={() => messageResident(p.resident)}>💬 Reply</button>
      </div>
    </div>
  );
}

/** 信息流里夹的一条商业广告：标着“广告”，点了看详情 */
function PromoCard({ p }: { p: Promo }) {
  useEffect(() => { sawPromo(p, 'feed'); }, [p]);
  return (
    <div className="post promo-post" onClick={() => openPromo(p)}>
      <div className="post-h">
        <span className="promo-ava" style={{ background: p.bg, color: p.fg }}>{[...p.adv][0] || 'Ad'}</span>
        <div><b>{p.adv}<em className="badge ad">Ad</em></b><small>Sponsored</small></div>
      </div>
      <p><b>{p.title}</b>{p.sub ? ` · ${p.sub}` : ''}</p>
      <div className="post-a"><button>See what it is</button></div>
    </div>
  );
}

/** 朋友圈（moments，只看好友）和小橙书（red，公开）共用的动态流 */
export default function Feed({ app }: { app: 'red' | 'moments' }) {
  const list = useNet((s) => s.feed[app]), me = useNet((s) => s.me), status = useNet((s) => s.status);
  const [text, setText] = useState(''); const [tag, setTag] = useState(''); const [filter, setFilter] = useState(''); const [img, setImg] = useState('');
  const [sort, setSort] = useState<'new' | 'hot' | 'mine'>('new');
  const promo = usePromo('feed'); /* 只在公开的小橙书里放，朋友圈不放 */
  useEffect(() => { if (status === 'on') send({ t: 'feed.list', app }); }, [app, status]);
  const post = () => { if (text.trim() && act({ t: 'feed.post', app, text, tag, img: img || undefined })) { setText(''); setTag(''); setImg(''); } };
  const snap = () => { const u = shot.small?.(); if (u) setImg(u); else toast('Can\'t take a photo right now'); };
  /* the public feed also carries the residents' posts (they play too, residentLife.ts), mixed in by time; the friends-only feed does not (they are nobody's friends on the server) */
  const [now] = useState(() => Date.now()), folk = useMemo(() => (app === 'red' ? residentPosts(now) : []), [app, now]);
  const all: (Post | ResidentPost)[] = folk.length ? [...list, ...folk].sort((a, b) => b.t - a.t) : list;
  const base = filter ? all.filter((p) => p.tag === filter) : all;
  // 热门：按“赞 + 评论 × 2”排，同分的新帖在前
  const shown = sort === 'mine' ? base.filter((p) => p.uid === me?.id) : sort === 'hot' ? [...base].sort((a, b) => (b.likes + b.comments.length * 2) - (a.likes + a.comments.length * 2) || b.t - a.t) : base;
  return (
    <div className="feed">
      <div className="compose">
        <textarea value={text} maxLength={280} rows={2} placeholder={app === 'red' ? 'What\'s happening in the 6ix? (public, no contact info)' : 'Share with your friends… (friends only)'} onChange={(e) => setText(e.target.value)} />
        {img && <div className="thumb"><img src={img} alt="Photo to post" /><button onClick={() => setImg('')}>✕</button></div>}
        <div className="compose-b">
          <button className="snap" title="Snap the current game view" onClick={snap}>📷 Photo</button>
          {app === 'red' && <select value={tag} onChange={(e) => setTag(e.target.value)}><option value="">Add a topic</option>{TAGS.map((t) => <option key={t} value={t}>{hashOf(t)}</option>)}</select>}
          <span>{text.length}/280</span><button disabled={!text.trim()} onClick={post}>Post</button>
        </div>
      </div>
      <div className="chips sorts"><button className={sort === 'new' ? 'on' : ''} onClick={() => setSort('new')}>Latest</button><button className={sort === 'hot' ? 'on' : ''} onClick={() => setSort('hot')}>🔥 Trending</button><button className={sort === 'mine' ? 'on' : ''} onClick={() => setSort('mine')}>My posts</button></div>
      {app === 'red' && <div className="chips"><button className={!filter ? 'on' : ''} onClick={() => setFilter('')}>All</button>{TAGS.map((t) => <button key={t} className={filter === t ? 'on' : ''} onClick={() => setFilter(t)}>{hashOf(t)}</button>)}</div>}
      {shown.map((p, i) => [app === 'red' && promo && sort !== 'mine' && i === Math.min(2, shown.length - 1) ? <PromoCard key={'promo:' + promo.id} p={promo} /> : null, 'resident' in p ? <ResidentCard key={p.id} p={p} /> : <Card key={p.id} p={p} mine={p.uid === me?.id} />])}
      {!shown.length && <Empty>{sort === 'mine' ? 'You haven\'t posted yet. Snap a photo and post one.' : app === 'moments' ? 'No posts from friends yet. Add a few friends or post something yourself.' : 'Nothing under this topic yet.'}</Empty>}
    </div>
  );
}

/** Chirp: the social app. Two timelines over the same two feeds the game always had: "For you" is the public one (`red`),
    "Friends" is the friends-only one (`moments`, which used to be a tab inside the chat app) */
export function Chirp({ back }: { back: () => void }) {
  const [tab, setTab] = useState<'red' | 'moments'>('red');
  return (
    <div className="ph-app chirp">
      <Head title="Chirp" sub={tab === 'red' ? 'For you · Public posts from around Toronto' : 'Friends · Only your friends see these'} onBack={back} />
      <div className="seg line">{(['red', 'moments'] as const).map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'red' ? 'For you' : 'Friends'}</button>)}</div>
      <div className="ph-body"><Feed key={tab} app={tab} /></div>
    </div>
  );
}

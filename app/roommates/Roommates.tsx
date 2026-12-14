'use client';
import dynamic from 'next/dynamic';
import {useEffect,useRef,useState} from 'react';
import {art,cardStory,cardTitle,habits,homes,inviteUrl,items,requestRoom,type Habit,type Home,type Item,type Room} from './model';
import type {AccountMode} from './RoommateAccount';
import {composerUrl} from '../socialLinks';
const Account=dynamic(()=>import('./RoommateAccount'),{ssr:false,loading:()=> <p role="status">Opening your album…</p>});
const lastKey='td-roommates-last';
const homeKeys:Home[]=['spadina','scarborough'], habitKeys:Habit[]=['supper','movies','coffee'];
let opening:{key:string;promise:ReturnType<typeof requestRoom>}|undefined;
function openOnce(code:string) {
  if(opening?.key===code)return opening.promise;
  const promise=requestRoom('open',{code}).finally(()=>{if(opening?.promise===promise)opening=undefined;});
  opening={key:code,promise};return promise;
}

function MovingCard({room}:{room:Room}) {
  const {host,guest,furnishing}=room;
  const split=guest && guest.home!==host.home;
  return <article className="rm-card" aria-label="Moving card"><div className="rm-scene">
    <img src={art(host.home)} alt={homes[host.home].alt}/>{split&&<img src={art(guest.home)} alt={homes[guest.home].alt}/>}
    {furnishing && <img className="rm-piece" src={'/promo/roommates/'+furnishing+'.webp'} alt={items[furnishing]}/>}
  </div><div className="rm-cardtext"><small>Toronto Days / Moving card</small><h1>{cardTitle(room)}</h1><p>{cardStory(room)}</p>
    <dl>{[host,...(guest?[guest]:[])].map((p,i)=><div key={i}><dt>{i?'Guest':'Host'}</dt><dd>{homes[p.home].short} · {habits[p.habit].name}</dd></div>)}</dl></div></article>;
}

export default function Roommates(){
  const [room,setRoom]=useState<Room|null>(null),[home,setHome]=useState<Home|null>(null),[habit,setHabit]=useState<Habit|null>(null);
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [badLink,setBadLink]=useState(false),[parent,setParent]=useState(''),[account,setAccount]=useState<AccountMode|null>(null);
  const [manual,setManual]=useState(''),[boot,setBoot]=useState(0);
  const [verified,setVerified]=useState(false);
  const getToken=useRef<(()=>Promise<string|null>)|null>(null);
  const shareFile=useRef<{key:string;file:File}|null>(null);
  const rev=useRef(0),pending=useRef(false);
  function remember(r:Room) {
    setRoom(r);
    if(r.role)try {localStorage.setItem(lastKey,r.code);}catch{}
  }
  useEffect(()=>{
    let active=true;
    const params=new URLSearchParams(location.search), mode=params.get('account');
    const signin=mode==='album'||mode==='resume'||mode==='save'?mode:null;
    setAccount(signin);setError('');setBadLink(false);setReady(false);
    let code=params.get('join') || '';
    if(!code&&!params.has('new')&&!signin)try{code=localStorage.getItem(lastKey)||'';}catch{}
    void (async()=>{
      // Account-based visits get their role before we count an invitation open.
      await openOnce(signin?'':code).then(data=>{if(active&&data.room&&!signin)remember(data.room);});
      if(!active)return;
      if(code){
        const result=await requestRoom('return',{code});
        if(active&&result.room)remember(result.room);
      }
      if(active)setReady(true);
    })().catch(e=>{if(active){setBadLink(!!code);setError(e.message);}});
    return ()=>{active=false;};
  },[boot]);
  const code=room?.code;
  const cardKey=room?JSON.stringify([code,room.host,room.guest,room.furnishing]):'';
  useEffect(()=>{
    if(!room?.guest || typeof navigator.canShare!=='function' || shareFile.current?.key===cardKey)return;
    let active=true;
    void import('./card').then(({renderCard})=>renderCard(room)).then(file=>{
      if(active)shareFile.current={key:cardKey,file};
    }).catch(()=>{});
    return ()=>{active=false;};
  },[cardKey,room]);
  useEffect(()=>{
    if(!code||!ready||parent||account==='album')return;
    let active=true;
    async function refresh(){
      if(document.visibilityState!=='visible'||pending.current)return;
      const before=rev.current;
      try {
        const token=await getToken.current?.();
        const data=await requestRoom('read',{code},token);
        if(active&&rev.current===before&&!pending.current&&data.room)setRoom(data.room);
      }catch{/* The existing card remains readable offline. */}
    }
    const timer=setInterval(refresh,18000);
    window.addEventListener('focus',refresh);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[code,ready,parent,account]);
  async function work(fn:()=>Promise<void>){
    if(pending.current)return;
    pending.current=true;rev.current++;setBusy(true);setError('');setNotice('');
    try{await fn();}catch(e){setError(e instanceof Error?e.message:'Please try again.');}
    finally{rev.current++;pending.current=false;setBusy(false);}
  }
  async function submit(){
    await work(async()=>{
      const action=room&&!parent?'join':'create';
      const result=await requestRoom(action,{home,habit,code,parent},await getToken.current?.());
      if(!result.room)return;
      remember(result.room);setParent('');setAccount(null);setVerified(false);getToken.current=null;history.replaceState(null,'',inviteUrl(result.room.code));
      document.querySelector('.rm-page')?.scrollTo(0,0);
    });
  }
  async function share(copy:boolean){
    if(!room)return;
    const url=inviteUrl(room.code);
    // Start native sharing within the click gesture. Count the intent separately from invitation opens.
    const caption=room.guest?cardTitle(room)+' '+habits[room.host.habit].name+' & '+habits[room.guest.habit].name+'. Would we make good roommates?':'Would you share a place in Toronto with me? Pick up the spare key.';
    void requestRoom('share',{code:room.code}).catch(()=>{});
    setNotice('');setManual('');
    try{
      if(!copy) {
        if(typeof navigator.share==='function') {
          const file=shareFile.current?.key===cardKey?shareFile.current.file:null;
          if(file && navigator.canShare?.({files:[file]})) await navigator.share({title:'Toronto Roommates',text:caption+' '+url,files:[file]});
          else await navigator.share({title:'Toronto Roommates',text:caption,url});
        }
        else window.open(composerUrl('x',caption,url),'_blank','noopener,noreferrer');
        return;
      }
      await navigator.clipboard.writeText(url);setNotice('Invitation link copied.');
    }catch(e){if((e as Error).name!=='AbortError')setManual(url);}
  }
  function passOn(){
    if(!room)return;
    setParent(room.code);setHome(null);setHabit(null);setManual('');setNotice('');
    document.querySelector('.rm-page')?.scrollTo(0,0);
  }
  const picking=!!parent || !room || (!room.role && !room.guest);
  const signedArea=account==='album';
  const accountPanel=account&&ready?<Account mode={account} code={code||''} onRoom={(r,token)=>{
    rev.current++;getToken.current=token;remember(r);setVerified(true);if(account==='save')setNotice('Saved to your Toronto album.');
    history.replaceState(null,'',inviteUrl(r.code)+'&account=resume');
  }}/>:null;
  return <div className="rm-page"><header className="rm-nav"><a className="rm-brand" href={process.env.NODE_ENV==='development'?'/':'https://torontodays.com'}><img src="/promo/toronto-days/icon.png" alt=""/>Toronto Days</a><a href="/roommates?account=album">My album ↗</a></header>
    <main className="rm-main">{signedArea||(account==='resume'&&!verified&&!badLink)?null:badLink?<section><h1>Find your own place.</h1><a className="rm-primary" href="/roommates?new=1">Pick an apartment</a></section>:picking?
      <><div className="rm-intro"><small>Toronto Roommates</small><h1>{room&&!parent?'A friend left you a key.':'Which keys would you take?'}</h1><p>{room&&!parent?'Choose your place and your house habit to reveal your moving card together.':'Two Toronto apartments. One spare key. Make your pick, then see where a friend would live.'}</p></div>
      <fieldset className="rm-homes"><legend>Pick your apartment</legend>{homeKeys.map(k=><button type="button" key={k} aria-pressed={home===k} onClick={()=>setHome(k)}><img src={art(k)} alt={homes[k].alt}/><div><strong>{homes[k].name}</strong><span>{homes[k].line}</span></div></button>)}</fieldset>
      <fieldset className="rm-habits"><legend>What do you bring to the house?</legend>{habitKeys.map(k=><button key={k} aria-pressed={habit===k} onClick={()=>setHabit(k)}><b>{habits[k].name}</b><span>{habits[k].line}</span></button>)}</fieldset>
      <button className="rm-primary" disabled={!ready||busy||!home||!habit} onClick={submit}>{busy?'Picking up your keys…':room&&!parent?'Reveal our moving card':'See my moving card'} →</button>
      <p className="rm-fine">About 30 seconds · Play without an account</p>{parent&&<button className="rm-text" onClick={()=>setParent('')}>Back to our card</button>}</>:
      room&&<div className="rm-result"><MovingCard room={room}/><section className="rm-side">
      <h2>{room.guest?'Your moving day':'Give someone the spare key'}</h2>
      <p>{room.guest?'Send the two picks together, or keep a copy of your card.':'One friend can take the second seat. Their picks will change this card for both of you.'}</p>
      <div className="rm-actions"><button className="rm-primary" onClick={()=>share(false)}>{room.guest?'Share our card':'Invite a roommate'} ↗</button><button onClick={()=>share(true)}>Copy link</button><button onClick={()=>work(async()=>{await (await import('./card')).downloadCard(room);})}>Download card</button></div>
      {manual&&<label>Copy your invitation<input readOnly value={manual} onFocus={e=>e.target.select()}/></label>}
      {room.role==='guest'&&(room.nextInvite?<a href={'/roommates?join='+room.nextInvite}>Open my follow-on invitation →</a>:<button className="rm-text" onClick={passOn}>Invite someone new to your own place →</button>)}
      {!room.role&&<a href="/roommates?new=1">Start my own moving card →</a>}
      {room.guest&&<section className="rm-next"><h2>Your first piece of furniture</h2>
        {room.furnishing?<p>Moved in with the <b>{items[room.furnishing].toLowerCase()}</b>.</p>:
        !room.unlocked?<p>Come back to this link after midnight in Toronto. Each of you gets a furniture vote.</p>:
        room.role&&room[room.role]?.furniture?<p>Your vote is in. Your roommate can use this link to cast theirs.</p>:
        room.role?<><p>Each of you gets one vote. If you split, the guest picks the first piece.</p><div className="rm-actions">{(['table','couch'] as Item[]).map(item=><button key={item} disabled={busy} onClick={()=>work(async()=>{const r=await requestRoom('furnish',{code,item},await getToken.current?.());if(r.room)remember(r.room);})}>{items[item]}</button>)}</div></>:<p>The two roommates can now pick furniture.</p>}
      </section>}
      {room.role&&!room.saved&&!account&&<button className="rm-text" onClick={()=>setAccount('save')}>Save to my Toronto album →</button>}
      {room.saved&&<a href="/roommates?account=album">Open my saved album →</a>}
      </section></div>}
      {account&&<div hidden={verified} className="rm-authwrap">{accountPanel}</div>}
      {notice&&<p className="rm-message" role="status">{notice}</p>}
      {error&&<div role="alert" className="rm-message">{error} {!ready&&<button onClick={()=>setBoot(n=>n+1)}>Retry</button>}</div>}
    </main><footer className="rm-foot"><a href={process.env.NODE_ENV==='development'?'/play':'https://app.torontodays.com/'}>Play the full game ↗</a><a href="https://torontodays.com/privacy">Privacy</a></footer></div>;
}

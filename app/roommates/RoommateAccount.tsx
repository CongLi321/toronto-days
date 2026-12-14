'use client';
import { ClerkProvider,useAuth,useClerk } from '@clerk/react';
import {useEffect,useRef,useState} from 'react';
import {cardTitle,requestRoom,type Room} from './model';

export type AccountMode='save'|'album'|'resume';
type Props={mode:AccountMode;code:string;onRoom:(room:Room,getToken:()=>Promise<string|null>)=>void};
function Account({mode,code,onRoom}:Props) {
  const {isLoaded,isSignedIn,getToken}=useAuth(), clerk=useClerk();
  const [rooms,setRooms]=useState<Room[]>([]),[message,setMessage]=useState(''),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false);
  const current=useRef(onRoom); current.current=onRoom;
  useEffect(()=>{
    if(!isLoaded || !isSignedIn) return;
    let active=true;
    setBusy(true);setMessage('');
    void (async()=>{
      const token=await getToken();
      if(!token)throw Error('Your sign-in expired.');
      const result=await requestRoom(mode==='resume'?'return':mode,{code},token);
      if(!active)return;
      if(mode==='resume'&&!result.room?.role)throw Error('This card belongs to a different account. Open My album to see your cards.');
      if(result.room)current.current(result.room, getToken);
      if(result.rooms)setRooms(result.rooms);
    })().catch(e=>{if(active)setMessage(e.message);}).finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;};
  },[mode,code,isLoaded,isSignedIn,getToken,attempt]);
  async function login(){
    setBusy(true);setMessage('');
    try {
      const back=new URL('/roommates',location.origin);
      back.searchParams.set('account',mode);
      if(code)back.searchParams.set('join',code);
      await clerk.client.signIn.authenticateWithRedirect({strategy:'oauth_google',redirectUrl:location.origin+'/sso-callback',redirectUrlComplete:back.href});
    } catch {setMessage('Google sign-in could not open. Try again.');setBusy(false);}
  }
  if(!isLoaded)return <p role="status">Opening Google sign-in…</p>;
  if(message)return <p role="alert">{message} <button onClick={()=>isSignedIn?setAttempt(a=>a+1):void login()}>Try again</button></p>;
  if(!isSignedIn)return <section className="rm-account"><h2>{mode==='album'?'Your moving album':'Keep your moving card'}</h2><p>Use your Toronto Days Google account to open your card on another device.</p><button className="rm-primary" disabled={busy} onClick={login}>Continue with Google</button></section>;
  if(busy)return <p role="status">Opening your moving album…</p>;
  if(mode==='album')return <section className="rm-account"><h2>Your moving album</h2>{rooms.length?rooms.map(r=><a className="rm-album-link" key={r.code} href={'/roommates?join='+r.code+'&account=resume'}>{cardTitle(r)} <span>Open →</span></a>):<p>Your saved moving cards will appear here.</p>}<a href="/roommates">Back to the apartments</a></section>;
  return null;
}
export default function RoommateAccount(props:Props){
  const key=process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return key?<ClerkProvider publishableKey={key}><Account {...props}/></ClerkProvider>:<p>Account saving is unavailable in this preview. Keep the invitation link to return on this browser.</p>;
}

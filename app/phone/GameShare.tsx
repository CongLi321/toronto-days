'use client';
import { useEffect, useRef, useState } from 'react';
import { inviteText, inviteUrl, miniDef, type MiniId } from '../miniGames';
import { useShareOffer } from '../shareBonus';
import SocialTargets from '../SocialTargets';

type Props = { game: MiniId; room?: string; result?: string };

function ShareOptions({ game, room, result }: Props) {
  const def = miniDef(game);
  const caption = room ? inviteText(game, room) : result + ' in ' + def.name + ' on Toronto Days. Your turn!';
  const base = room ? inviteUrl(location.href, game, room) : location.origin + location.pathname + '?arcade=' + game;
  const offer = useShareOffer(base), link = offer.link;
  const filename = 'Toronto Days-' + def.name.replaceAll(' ', '-') + '.png';
  const [image, setImage] = useState<{url: string; file: File | null}>();
  const [note, setNote] = useState('');
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800; canvas.height = 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#2b2540'; ctx.fillRect(0,0,800,800);
    ctx.fillStyle = '#ffda56'; ctx.fillRect(54,64,98,9);
    ctx.fillStyle = '#e4d8ff'; ctx.font = 'bold 30px system-ui'; ctx.fillText('Toronto Days  /  Toronto Arcade',54,132);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 70px system-ui'; ctx.fillText(def.name,50,284,695);
    ctx.font = '44px system-ui'; ctx.fillText(room ? 'Play a round with me.' : (result || 'Game over'),54,378,690);
    ctx.fillStyle = '#e5dcff'; ctx.fillRect(50,478,700,190);
    ctx.fillStyle = '#342944'; ctx.font = 'bold 27px system-ui'; ctx.fillText(room ? 'JOIN WITH ROOM CODE' : 'PLAY IT ON YOUR PHONE',82,542);
    ctx.font = 'bold 52px system-ui'; ctx.fillText(room || 'Phone  /  Games',82,619,615);
    ctx.fillStyle = '#ffda56'; ctx.font = 'bold 28px system-ui'; ctx.fillText('app.torontodays.com',54,744);
    let active = true;
    let objectUrl = '';
    canvas.toBlob(blob => {
      if (!active || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setImage({url:objectUrl, file:typeof File === 'function' ? new File([blob], filename, {type:'image/png'}) : null});
    }, 'image/png');
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [def.name, filename, result, room]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setNote('Link copied.'); }
    catch { field.current?.focus(); field.current?.select(); setNote('Select and copy the link above.'); }
  };

  return <div className="mg-share-options">
    {image && <img src={image.url} alt={room ? def.name + ' invitation with room code ' + room : def.name + ' result card'}/>}
    <SocialTargets caption={caption} link={link} hint={offer.hint} onShared={offer.sent} image={image} filename={filename} linkFirst={!!room}/>
    <label>{room ? 'Room link' : 'Game link'}<input ref={field} value={link} readOnly onFocus={e => e.target.select()}/></label>
    <div className="mg-acts">
      <button type="button" className="mg-btn" onClick={() => void copy()}>Copy link</button>
      {room && typeof navigator.share === 'function' && <button type="button" className="mg-btn" onClick={async () => {
        try { await navigator.share({ title: def.name + ' on Toronto Days', text: caption, url: link }); offer.sent(); }
        catch (error) { if ((error as Error).name !== 'AbortError') setNote('Copy the room link to send your invite.'); }
      }}>Send room link</button>}
    </div>
    {note && <small role="status">{note}</small>}
  </div>;
}

export default function GameShare(props: Props) {
  const [open, setOpen] = useState(false);
  return <div className="mg-share">
    <button className="mg-btn go" aria-expanded={open} onClick={() => setOpen(!open)}>{props.room ? 'Share invite' : 'Share result'}</button>
    {open && <ShareOptions {...props}/>}
  </div>;
}

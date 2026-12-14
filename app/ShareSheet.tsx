'use client';
// Photos and cards are rendered on-device. Selecting a destination prepares its share action.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNet } from './net';
import { PALETTE, unpackLook } from './Person';
import { usePortrait } from './portrait';
import { shareEnv, shareName } from './shareCard';
import { useShareOffer } from './shareBonus';
import { PlatformPicker, canShareFile } from './SocialTargets';
import { type SocialTarget } from './socialLinks';
import PlatformPost from './PlatformPost';
import { drawPoster, posterFile, posterUrl } from './shareDraw';
import { closeShare, logShare, shareCardOf, useShare, type ShareNow } from './shareUi';
import { useGame } from './store';
import { metric } from './trialMetrics';
import './share.css';

/** 留影卡没带街景时，告诉玩家为什么（别的卡不带街景不用解释） */
const WHY: Record<Exclude<ShareNow['why'], ''>, string> = {
  peers: 'Other players are on this street right now and their names would show up in the shot, so this image has no street view. Try again somewhere with no other players around.',
  visit: 'This is a friend\'s home, so it stays out of the share image.',
  none: 'Can\'t capture the scene right now, so this image has no street view.',
};
const HOLD_TIP = 'Try a long press on the image above: you can usually save or forward it. If it won\'t save, tap the top-right corner, open it in your browser and save from there.';
function Sheet({ now }: { now: ShareNow }) {
  const offer = useShareOffer(now.link);
  const look = useGame((s) => s.look), me = useNet((s) => s.me), face = usePortrait(look);
  /* 卡上的字在打开的那一刻定下来：面板开着的时候游戏里的钟还在走，不能让图跟着一遍一遍重画 */
  const card = useMemo(() => shareCardOf(now.kind, now.arg), [now]);
  const plainPhoto = now.kind === 'photo' && !now.arg.id;
  const characterName = useGame(s => s.name);
  const name = shareName(me?.name || characterName), faceBg = PALETTE.shirt[unpackLook(look).shirt] || '#5b8fd0';
  const [pic, setPic] = useState<{ url: string; file: File | null } | null>(null), [bad, setBad] = useState(false);
  const [note, setNote] = useState(''), [copied, setCopied] = useState(false);
  const [target, setTarget] = useState<SocialTarget>('x');
  const [sharing, setSharing] = useState(false), [nativeFailed, setNativeFailed] = useState(false);
  const sheet = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* 画图。头像是排队拍的，可能比面板晚到：到了以后 face 变了，这里再画一次；新图画好之前先留着旧的那张 */
  useEffect(() => {
    if (!card) { closeShare(); return; }
    let live = true;
    const render = async () => {
      if (plainPhoto && now.photo) {
        setPic({ url: now.photo, file: null });
        const blob = await (await fetch(now.photo)).blob();
        if (live && typeof File !== 'undefined') setPic({ url: now.photo, file: new File([blob], card.file + '.jpg', { type: blob.type }) });
        return;
      }
      const canvas = await drawPoster({ card, name, face, faceBg, photo: now.photo });
      if (!live) return;
      const url = posterUrl(canvas);
      setPic({ url, file: null });
      const file = await posterFile(canvas, card.file);
      if (live && file) setPic({ url, file });
    };
    void render().catch(() => { if (live) setBad(true); });
    return () => { live = false; };
  }, [card, name, face, faceBg, plainPhoto, now.photo]);
  useEffect(() => {
    /* 面板开着的时候键盘只归面板：Esc 关面板；别的键不往下传，免得按 M、P 触发游戏的快捷键（它们都挂在 window 上，焦点在不在面板里都收得到）。
       只拦“往下传”，不拦默认动作：文案框里照样能 Ctrl+C，按钮照样能用回车点 */
    const key = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') closeShare(); };
    window.addEventListener('keydown', key, true);
    /* 把焦点挪到面板上：不然焦点还留在刚才点的那个入口按钮上，再按一下回车就又开了一次 */
    sheet.current?.focus();
    return () => { window.removeEventListener('keydown', key, true); if (timer.current) clearTimeout(timer.current); };
  }, []);
  if (!card) return null;

  const captionAndLink = card.caption + '\n' + offer.link;
  const copy = async () => {
    logShare('copy');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('No clipboard');
      await navigator.clipboard.writeText(captionAndLink);
      setNote(''); setCopied(true); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setCopied(false), 2000);
    } catch { box.current?.focus(); box.current?.select(); setNote('Couldn\'t copy automatically. The caption is selected: long-press it or press Ctrl+C.'); }
  };
  const sys = async () => {
    const file = pic?.file;
    if (!file || sharing) return;
    setSharing(true);
    try {
      const payload = { files: [file], text: card.caption, url: offer.link };
      await navigator.share(navigator.canShare?.(payload) ? payload : { files: [file] });
      offer.sent(); logShare('sys'); metric('shareAccepted'); setNote('');
    } catch (e) {
      if ((e as {name?: string} | null)?.name !== 'AbortError') {
        setNativeFailed(true);
        setNote('The device share menu is unavailable. Use the selected platform to share.');
      }
    } finally { setSharing(false); }
  };
  const holdTip = shareEnv(navigator.userAgent) !== 'other' ? HOLD_TIP : '';
  const canSys = !nativeFailed && !!pic?.file && canShareFile(pic.file);
  const select = (id: SocialTarget | null) => { if (id) setTarget(id); setNote(''); };
  const title = plainPhoto ? 'Share your photo' : 'Share your card';
  return (
    <div className="sh-scrim" onClick={closeShare}>
      <div className={now.photo && plainPhoto ? "sh sh-photo" : "sh"} ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sh-h"><b>{title}</b><button aria-label="Close" onClick={closeShare}>✕</button></div>
        <div className="sh-pic">
          {/* 长按（电脑上是右键）记一次“长按过”，不拦默认的菜单：存图、转发靠的就是它 */}
          {pic ? <img className="sh-img" src={pic.url} alt={plainPhoto && now.photo ? 'Your captured game scene' : 'Your Toronto Days share card'} onContextMenu={() => logShare('hold')} /> : <div className="sh-wait">{bad ? 'The image didn\'t render. Close this and try again.' : 'Drawing…'}</div>}
        </div>
        <div className="sh-body">
          {now.kind === 'photo' && now.why && <p className="sh-why">{WHY[now.why]}</p>}
          {pic && <>
            <p className="share-bonus-hint">{offer.hint}</p>
            <PlatformPicker caption={card.caption} link={offer.link} target={target} onSelect={select} />
            <PlatformPost target={target} caption={card.caption} link={offer.link} image={pic}
              filename={card.file+'.jpg'} feedback={setNote} className="sh-btn" />
          </>}
          <div className="sh-row">
            {canSys && (target === 'instagram' || target === 'tiktok') && <button className="sh-btn ghost" disabled={sharing} onClick={sys}>Send image with device menu</button>}
            {pic && !holdTip && <a className="sh-btn ghost" href={pic.url} download={card.file + '.jpg'} onClick={() => logShare('save')}>Download image</a>}
            <button className="sh-btn ghost" onClick={copy}>{copied ? 'Copied' : 'Copy caption & link'}</button>
          </div>
          {holdTip && <p className="sh-tip">{holdTip}</p>}
          {note && <p className="sh-note" role="status">{note}</p>}
          <textarea ref={box} aria-label="Photo or card caption" className="sh-cap" readOnly rows={3} value={captionAndLink} />
        </div>
      </div>
    </div>
  );
}

/** 挂在游戏画面外面的一层：没人说“打开”的时候什么都不画 */
export default function ShareSheet() {
  const now = useShare();
  /* 面板开着的时候换了一种卡（比如从控制台再开一张）：整个重来，不带着上一张的图和提示 */
  return now ? <Sheet key={now.kind + ':' + (now.arg.id || '')} now={now} /> : null;
}

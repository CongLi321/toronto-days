'use client';
// Sign-up: the avatar stands in the top part of the screen; a white sheet rises from the bottom with the choices and one big green button.
// Steps: avatar (tabs and sliders) → two traits (cards) → big dream (list) → origin draw and where to live (OriginDraw.tsx).
import { litMat, litTex, textTex, winPair, winTex } from './night';
import { useEffect, useRef, useState, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three'; import { CREATE_FOV } from './createAim';
import Person, { PALETTE } from './Person'; import { EYE_COLORS, EYE_NAMES, FACE_WEAR, HAIR_STYLES, HEAD_WEAR, SHAPES, packLook, randomLook, unpackLook, type Look } from './lookCode';
import { createCharacter, get, set, useGame } from './store';
import { startAtSquare } from './firstMeet';
import { square } from '../server/firstParty.mjs';
import { joinPublicPlace } from './socialSquare';
import { DREAMS, TRAITS } from './data';
import MusicButton from './MusicButton';
import OriginDraw from './OriginDraw'; import { nameTrouble, pickName } from './nameIdeas';
import { metric } from './trialMetrics';
import { syncProfile } from './net'; import { checkName } from '../server/names.mjs';
import './create2.css';

/** What the camera shows on the sign-up page: the face up close, or the whole body. The panel switches it; the scene reads it every frame */
export const createView = { face: true, step: 0 };
/* Body: the figure stands in the top part of the screen, above the sheet (camera 1.5 up, 11 back, looking down a little).
   Face: close to the head. Numbers are for the 0.42-scale figure on its 0.12 platform (top of the head about y = 2.2). */
const VIEW = { body: { pos: [0, 1.5, 11], look: [0, -1.05, 0] }, face: { pos: [0, 1.98, 2.9], look: [0, 1.36, 0] } } as const;

/** The 3D part of sign-up: the figure on a small round platform; it turns slowly in Body view and faces you in Face view */
export function CreateScene() {
  const look = useGame((s) => s.look); const { camera, size } = useThree(); const g = useRef<THREE.Group>(null!);
  const at = useRef(new THREE.Vector3(...VIEW.face.pos)), to = useRef(new THREE.Vector3(...VIEW.face.look)), want = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3() }), []);
  useEffect(() => { const c = camera as THREE.PerspectiveCamera; c.position.copy(at.current); c.fov = CREATE_FOV; c.near = 0.1; c.far = 900;
    if (size.width >= 900 && size.height >= 540) c.setViewOffset(size.width, size.height, size.width * 0.195, -size.height * 0.10, size.width, size.height);
    c.updateProjectionMatrix(); c.lookAt(to.current);
    return () => { c.clearViewOffset(); c.updateProjectionMatrix(); }; }, [camera, size.width, size.height]);
  useFrame((_, dt) => {
    const close = createView.face && createView.step === 0, v = close ? VIEW.face : VIEW.body, k = Math.min(1, dt * 5);
    at.current.lerp(want.p.set(v.pos[0], v.pos[1], v.pos[2]), k); to.current.lerp(want.l.set(v.look[0], v.look[1], v.look[2]), k); camera.position.copy(at.current); camera.lookAt(to.current);
    if (!g.current) return;
    if (close) { let d = -g.current.rotation.y % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; g.current.rotation.y += d * Math.min(1, dt * 6); }
    else g.current.rotation.y += dt * 0.5;
  });
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}><circleGeometry args={[520, 48]} /><meshLambertMaterial color="#a3c5b3" /></mesh>
      <Skyline />
      <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[1.3, 1.45, 0.12, 40]} /><meshLambertMaterial color="#ebcb96" /></mesh>
      <group ref={g} position={[0, 0.12, 0]}><Person look={look} anim="Idle" scale={0.42} /></group>
    </group>
  );
}

/** 建角色时身后的多伦多：平安、CN 塔、丰业广场、奥拉、一片老公寓，加一块“来了就是多伦多人”的牌子 */
function Skyline() {
  const T = useMemo(() => {
    const glass = winTex('#86c9e6', '#dff3fc'), tan = winTex('#e0c39a', '#33304a'), lit = litTex(11);
    const mk = (t: THREE.Texture, rx: number, ry: number) => { const [m, l] = winPair(t, lit, rx, ry); return litMat(m, l, '#ffffff', 1); };
    return { glass: (rx: number, ry: number) => mk(glass, rx, ry), tan: (rx: number, ry: number) => mk(tan, rx, ry), sign: textTex('#d32f2f', 'You\'re a Torontonian now', '#fff7e0', 1024, 160), roof: new THREE.MeshLambertMaterial({ color: '#cfe6f2' }) };
  }, []);
  const towers = useMemo(() => {
    let seed = 2025; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const far: { x: number; z: number; w: number; h: number; tan: boolean }[] = [], near: typeof far = [];
    for (let x = -62; x <= 66; x += 7) far.push({ x: x + rnd() * 3, z: -58 - rnd() * 22, w: 4.5 + rnd() * 2.5, h: 14 + rnd() * 34, tan: rnd() < 0.3 });
    // 近处一排矮矮的老公寓
    for (let x = -34; x <= 38; x += 3.3) near.push({ x: x + rnd(), z: -27 - rnd() * 4, w: 2.8, h: 2.6 + rnd() * 2.6, tan: true });
    return { far, near };
  }, []);
  const tall = (x: number, z: number, h: number, w: number, tip: number, key: string) => (
    <group key={key} position={[x, 0, z]}>
      <mesh position={[0, h * 0.25, 0]} material={T.glass(2, 10)}><boxGeometry args={[w, h * 0.5, w]} /></mesh>
      <mesh position={[0, h * 0.66, 0]} material={T.glass(2, 7)}><boxGeometry args={[w * 0.74, h * 0.32, w * 0.74]} /></mesh>
      <mesh position={[0, h * 0.91, 0]} material={T.glass(1, 4)}><boxGeometry args={[w * 0.48, h * 0.18, w * 0.48]} /></mesh>
      <mesh position={[0, h + tip / 2, 0]} material={T.roof}><coneGeometry args={[w * 0.2, tip, 6]} /></mesh>
    </group>
  );
  // 材质是在这里现造的，所以整块只算一次：换肤色、换衣服引起重渲染时不会重复造
  return useMemo(() => (
    <group>
      {/* 远处的天际线：放远了才能把最高的楼装进画面；横向拉宽，免得远了显得太细 */}
      <group position={[-30, 0, -225]} scale={[2.6, 1, 1]}>
        {towers.far.map((t, i) => <mesh key={i} position={[t.x, t.h / 2, t.z]} material={t.tan ? T.tan(1, Math.max(2, Math.round(t.h / 5))) : T.glass(2, Math.max(2, Math.round(t.h / 4)))}><boxGeometry args={[t.w, t.h, t.w]} /></mesh>)}
        {tall(-6, -70, 96, 9, 12, 'pingan')}{tall(24, -66, 62, 7, 8, 'diwang')}{tall(46, -72, 74, 6.5, 2, 'kk')}
        {/* CN 塔：一节一节往上收 */}
        <group position={[-34, 0, -64]}>{[0, 1, 2, 3].map((i) => <mesh key={i} position={[0, 8 + i * 15, 0]} material={T.glass(2, 5)}><cylinderGeometry args={[4.2 - i * 0.9, 4.8 - i * 0.9, 16, 14]} /></mesh>)}<mesh position={[0, 68, 0]} material={T.roof}><coneGeometry args={[1.6, 10, 14]} /></mesh></group>
      </group>
    </group>
  ), [T, towers]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** One line of local flavour on each trait card (the rule itself comes from data.ts TRAITS) */
const TRAIT_FLAVOUR: Record<string, string> = {
  hustle: 'Sees a side gig in everything. Picks up extra shifts and the boss notices.',
  foodie: 'Knows where the best patty, pho and peameal are. A good meal goes further.',
  night: 'Runs on the Blue Night bus. The late shift barely tires you.',
  social: 'Chats with everyone on the streetcar. Friends come easy.',
  gym: 'Leg day, then a run on the Martin Goodman Trail. Fitness grows fast.',
  nerd: 'Hackathons and side projects. Picks up tech skills quickly.',
  clean: 'Shoes off at the door, always. Stays fresh longer.',
  chill: 'Patio weather is the whole point. Rarely bored, never in a rush.',
};
const DREAM_ICON: Record<string, string> = { house: '🏡', boss: '🏪', coder: '💻', friends: '🤝', cozy: '🛋️', hukou: '🍁' };
const TABS = [['head', '🙂', 'Head'], ['hair', '✂️', 'Hair'], ['skin', '🎨', 'Skin'], ['body', '🧍', 'Body'], ['style', '👕', 'Style']] as const;
type Tab = (typeof TABS)[number][0];
const STEPS = ['Create your avatar', 'Pick two traits', 'Your big dream', 'Your backstory'];

const Dots = ({ title, list, value, onPick, names }: { title: string; list: string[]; value: number; onPick: (i: number) => void; names?: string[] }) => (
  <div className="cz-row"><b>{title}</b><div className="cz-dotsw">{list.map((c, i) => <button type="button" key={c + i} aria-label={`${title} ${names?.[i] || i + 1}`} title={names?.[i]} aria-pressed={i === value} className={i === value ? 'on' : ''} style={{ background: c }} onClick={() => onPick(i)} />)}</div></div>
);
const Chips = ({ title, list, value, onPick }: { title: string; list: string[]; value: number; onPick: (i: number) => void }) => (
  <div className="cz-row"><b>{title}</b><div className="cz-chips">{list.map((t, i) => <button type="button" key={t} aria-pressed={i === value} className={i === value ? 'on' : ''} onClick={() => onPick(i)}>{t}</button>)}</div></div>
);

/** Sign-up: avatar → two traits → big dream → origin draw and where to live */
export function CreatePanel() {
  const look = useGame((s) => s.look); const l = unpackLook(look);
  const [step, setStep] = useState(0); const [name, setName] = useState(''); const [traits, setTraits] = useState<string[]>([]); const [dream, setDream] = useState('house');
  const [tab, setTab] = useState<Tab>('head'), [face, setFace] = useState(true), [undoN, setUndoN] = useState(0); const past = useRef<number[]>([]);
  /* a brand-new player still has the default look (a grey-haired man): start from a clean random one */
  useEffect(() => { if (look === 4321) set({ look: randomLook(Math.random, true) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { createView.face = face; createView.step = step; }, [face, step]);
  const change = (next: number) => { if (next === look) return; past.current.push(look); if (past.current.length > 40) past.current.shift(); setUndoN(past.current.length); set({ look: next }); };
  const pick = (k: keyof Look, i: number) => change(packLook({ ...l, [k]: i }));
  const undo = () => { const p = past.current.pop(); setUndoN(past.current.length); if (p !== undefined) set({ look: p }); };
  const shuffle = () => {
    if (step === 0) change(randomLook(Math.random, false));
    else if (step === 1) setTraits(Object.keys(TRAITS).sort(() => Math.random() - 0.5).slice(0, 2));
    else if (step === 2) { const ids = Object.keys(DREAMS); setDream(ids[Math.floor(Math.random() * ids.length)]); }
  };
  const toggle = (id: string) => setTraits((t) => (t.includes(id) ? t.filter((x) => x !== id) : t.length < 2 ? [...t, id] : [t[1], id]));
  const ck = checkName(name), nm = ck.ok ? ck.text : name.trim(), bad = name ? nameTrouble(name) : '';
  const finish = (origin: string, start: string) => {
    if (get().created) return;
    const meetInSquare = startAtSquare(location.search);
    createCharacter({ name: nm, look, traits, dream, start, socialStart: true }, false, origin);
    syncProfile();
    if (meetInSquare) joinPublicPlace(square);
  };
  const who = nm || 'you';
  return (
    <div className="cz">
      <div className="cz-top">
        {step > 0 ? <button type="button" className="cz-round" aria-label="Back" onClick={() => setStep(step - 1)}>‹</button> : <span />}
        <div className="cz-right">
          <MusicButton className="cz-round" />
          {step === 0 && <button type="button" className="cz-round" aria-label="Undo" disabled={!undoN} onClick={undo}>↶</button>}
          {step < 3 && <button type="button" className="cz-round" aria-label="Randomize" onClick={shuffle}>🔀</button>}
        </div>
      </div>
      <div className="cz-title"><b>{STEPS[step]}</b><div className="cz-dots">{STEPS.map((t, i) => <i key={t} className={i === step ? 'on' : i < step ? 'past' : ''} />)}</div></div>
      {step === 0 && <div className="cz-view" role="group" aria-label="View"><button type="button" className={face ? 'on' : ''} onClick={() => setFace(true)}>Face</button><button type="button" className={face ? '' : 'on'} onClick={() => setFace(false)}>Body</button></div>}
      <section className={step === 0 ? 'cz-sheet' : 'cz-sheet tall'}>
        {step === 0 && (
          <>
            <div className="cz-name">
              <label><span>@</span><input value={name} maxLength={12} placeholder="your name" aria-label="What's your name?" onChange={(e) => setName(e.target.value)} /></label>
              <small aria-live="polite">{bad}</small>
              {!ck.ok && <button type="button" className="ghost" onClick={() => setName(pickName(Math.random, name))}>🎲 Pick one for me</button>}
            </div>
            <div className="cz-edit">
              <nav className="cz-tabs" aria-label="What to change">{TABS.map(([id, icon, t]) => <button type="button" key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setFace(id !== 'body' && id !== 'style'); }}><span>{icon}</span>{t}</button>)}</nav>
              <div className="cz-pane">
                {(tab === 'head' || tab === 'body') && SHAPES.filter((sh) => sh.tab === tab).map((sh) => (
                  <div className="cz-row" key={sh.k}><b>{sh.name}</b>
                    <input type="range" min={-4} max={4} step={1} value={l[sh.k]} aria-label={sh.name} onChange={(e) => pick(sh.k, +e.target.value)} />
                    <div className="ends"><span>{sh.lo}</span><span>{sh.hi}</span></div>
                  </div>
                ))}
                {tab === 'head' && <><Dots title="Eyes" list={EYE_COLORS} names={EYE_NAMES} value={l.eye} onPick={(i) => pick('eye', i)} /><Chips title="Glasses" list={FACE_WEAR} value={l.face} onPick={(i) => pick('face', i)} /></>}
                {tab === 'hair' && <><Chips title="Hairstyle" list={HAIR_STYLES} value={l.cut} onPick={(i) => pick('cut', i)} /><Dots title="Hair colour" list={PALETTE.hair} value={l.hair} onPick={(i) => pick('hair', i)} /><Chips title="Hat" list={HEAD_WEAR} value={l.hat} onPick={(i) => pick('hat', i)} /></>}
                {tab === 'skin' && <Dots title="Skin tone" list={PALETTE.skin} value={l.skin} onPick={(i) => pick('skin', i)} />}
                {tab === 'body' && <Chips title="Body type" list={['Masculine', 'Feminine']} value={l.sex} onPick={(i) => pick('sex', i)} />}
                {tab === 'style' && <><Dots title="Top" list={PALETTE.shirt} value={l.shirt} onPick={(i) => pick('shirt', i)} /><Dots title="Pants" list={PALETTE.pants} value={l.pants} onPick={(i) => pick('pants', i)} /></>}
              </div>
            </div>
            <div className="cz-foot"><button type="button" className="cz-go" disabled={!ck.ok} onClick={() => setStep(1)}>{ck.ok ? 'Complete avatar' : 'Type a name to continue'}</button></div>
          </>
        )}
        {step === 1 && (
          <>
            <div className="cz-body">
              <p className="cz-ask">Choose 2 traits for {who}.</p>
              <div className="cz-cards">{Object.entries(TRAITS).map(([id, t]) => <button type="button" key={id} aria-pressed={traits.includes(id)} className={traits.includes(id) ? 'on' : ''} onClick={() => { metric('choice'); toggle(id); }}><i>{t.icon}</i><b>{t.name}</b><small>{TRAIT_FLAVOUR[id] || ''}</small><em>{t.desc}</em></button>)}</div>
            </div>
            <div className="cz-foot"><button type="button" className="cz-go" disabled={traits.length < 2} onClick={() => setStep(2)}>{traits.length < 2 ? `Choose ${2 - traits.length} more` : 'Continue'}</button></div>
          </>
        )}
        {step === 2 && (
          <>
            <div className="cz-body">
              <p className="cz-ask">What's {who === 'you' ? 'your' : who + "'s"} big dream? Reach it for a $5,000 reward.</p>
              <div className="cz-list">{Object.entries(DREAMS).map(([id, d]) => <button type="button" key={id} aria-pressed={dream === id} className={dream === id ? 'on' : ''} onClick={() => setDream(id)}><i>{DREAM_ICON[id] || '⭐'}</i><b>{d.name}</b><small>{d.desc}</small></button>)}</div>
            </div>
            <div className="cz-foot"><button type="button" className="cz-go" onClick={() => setStep(3)}>Continue</button></div>
          </>
        )}
        {step === 3 && <div className="cz-body"><div className="create at-lot"><OriginDraw name={nm} look={look} onDone={finish} /></div></div>}
      </section>
    </div>
  );
}

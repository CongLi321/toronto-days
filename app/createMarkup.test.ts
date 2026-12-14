// The sign-up page (Create.tsx, styles in create2.css) was rewritten as an avatar creator: avatar → two traits → big dream → origin draw.
// These checks read the source, the same way phoneFit.test.ts reads Hud.tsx: they pin the pieces other files and other tests lean on
// (the cz-* class names and their stylesheet, the four steps, the camera switch the 3D scene reads, the shape sliders of lookCode.ts),
// so a change on one side shows up here instead of silently un-styling the page.
// Run: npx tsx --test app/createMarkup.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DREAMS, TRAITS } from './data';
import { SHAPES } from './lookCode';

const read = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8');
const tsx = read('Create.tsx'), css = read('create2.css').replace(/\/\*[\s\S]*?\*\//g, '');
const uniq = (list: Iterable<string>) => [...new Set(list)].sort();
/** every cz-* word inside a className in Create.tsx */
const used = uniq([...tsx.matchAll(/className=(?:"([^"]*)"|\{([^}]*)\})/g)].flatMap((m) => (m[1] ?? m[2]).match(/\bcz(?:-[a-z0-9]+)*\b/g) || []));
/** every .cz-* class create2.css has a rule for */
const styled = uniq([...css.matchAll(/\.(cz(?:-[a-z0-9]+)*)\b/g)].map((m) => m[1]));

test('class names: every cz-* class the page uses has a rule in create2.css, and create2.css styles nothing the page no longer has', () => {
  assert.ok(tsx.includes("import './create2.css';"), 'Create.tsx brings its own stylesheet');
  assert.ok(used.length >= 18, `the page uses ${used.length} cz-* classes`);
  for (const c of used) assert.ok(styled.includes(c), `.${c} is used in Create.tsx but create2.css has no rule for it`);
  for (const c of styled) assert.ok(used.includes(c), `create2.css styles .${c}, which Create.tsx no longer uses`);
  for (const c of ['cz', 'cz-top', 'cz-title', 'cz-dots', 'cz-name', 'cz-view', 'cz-sheet', 'cz-tabs', 'cz-pane', 'cz-row', 'cz-dotsw', 'cz-chips', 'cz-cards', 'cz-list', 'cz-foot', 'cz-go']) assert.ok(used.includes(c), c);
});

test('four steps in order: avatar, two traits, big dream, origin draw; each has its own block and its own way forward', () => {
  const steps = /const STEPS = \[([^\]]+)\]/.exec(tsx); assert.ok(steps, 'STEPS');
  assert.deepEqual(steps![1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')), ['Create your avatar', 'Pick two traits', 'Your big dream', 'Your backstory']);
  /* one dot per step under the title */
  assert.match(tsx, /className="cz-dots">\{STEPS\.map\(/);
  /* step 0: name, Face / Body switch, the editor; "Complete avatar" stays disabled until the name passes the server's own check */
  assert.match(tsx, /step === 0 && \(\s*<>\s*<div className=\"cz-name\">/); assert.match(tsx, /<input value=\{name\} maxLength=\{12\}/);
  assert.match(tsx, /step === 0 && <div className="cz-view" role="group" aria-label="View">/);
  assert.match(tsx, /className="cz-go" disabled=\{!ck\.ok\} onClick=\{\(\) => setStep\(1\)\}/); assert.ok(tsx.includes("import { syncProfile } from './net'; import { checkName } from '../server/names.mjs';"));
  /* step 1: the traits come from data.ts, exactly two are needed */
  assert.match(tsx, /step === 1 && \(/); assert.match(tsx, /className="cz-cards">\{Object\.entries\(TRAITS\)\.map\(/); assert.match(tsx, /className="cz-go" disabled=\{traits\.length < 2\} onClick=\{\(\) => setStep\(2\)\}/);
  assert.ok(tsx.includes('t.length < 2 ? [...t, id] : [t[1], id]'), 'a third pick replaces the oldest: never more than two');
  /* step 2: the dreams come from data.ts, one is always chosen */
  assert.match(tsx, /step === 2 && \(/); assert.match(tsx, /className="cz-list">\{Object\.entries\(DREAMS\)\.map\(/); assert.match(tsx, /useState\('house'\)/); assert.ok(DREAMS.house, 'the default dream exists');
  /* step 3: the origin draw sits in the old .create panel (phoneFit.test.ts covers that panel on phones) and finishes sign-up */
  assert.match(tsx, /step === 3 &&[^\n]*className="create at-lot"[^\n]*<OriginDraw[^\n]*onDone=\{finish\}/);
  assert.match(tsx, /const finish = [\s\S]*?createCharacter\(\{[^}]*\bname: nm\b[^}]*\btraits\b[^}]*\bdream\b[^}]*socialStart: true[^}]*\}[^;]*;\s*syncProfile\(\)/, 'finishing creates the character with the name, look, traits and dream chosen on the earlier steps');
  /* back on every step but the first; undo only while editing the avatar; shuffle on the three choosing steps */
  assert.match(tsx, /step > 0 \? <button type="button" className="cz-round" aria-label="Back" onClick=\{\(\) => setStep\(step - 1\)\}>/);
  assert.match(tsx, /step === 0 && <button type="button" className="cz-round" aria-label="Undo"/); assert.match(tsx, /step < 3 && <button type="button" className="cz-round" aria-label="Randomize"/);
  /* every trait the page can show has its flavour line, every dream its icon */
  const block = (name: string) => { const at = tsx.indexOf('const ' + name); assert.ok(at >= 0, name); return tsx.slice(at, tsx.indexOf('};', at)); };
  for (const id of Object.keys(TRAITS)) assert.match(block('TRAIT_FLAVOUR'), new RegExp(`\\b${id}:`), 'flavour line for trait ' + id);
  for (const id of Object.keys(DREAMS)) assert.match(block('DREAM_ICON'), new RegExp(`\\b${id}:`), 'icon for dream ' + id);
});

test('the camera switch: createView starts on the face at step 0, the scene reads it every frame, and both views are defined', () => {
  assert.ok(tsx.includes('export const createView = { face: true, step: 0 };'));
  assert.match(tsx, /useEffect\(\(\) => \{ createView\.face = face; createView\.step = step; \}, \[face, step\]\);/, 'the panel writes it');
  assert.match(tsx, /const close = createView\.face && createView\.step === 0, v = close \? VIEW\.face : VIEW\.body/, 'the scene reads it: the face view only while editing the avatar');
  const view = /const VIEW = \{ body: \{ pos: \[([^\]]+)\], look: \[([^\]]+)\] \}, face: \{ pos: \[([^\]]+)\], look: \[([^\]]+)\] \} \} as const;/.exec(tsx); assert.ok(view, 'VIEW');
  const [bp, bl, fp, fl] = view!.slice(1).map((s) => s.split(',').map(Number));
  for (const v of [bp, bl, fp, fl]) { assert.equal(v.length, 3); assert.ok(v.every(Number.isFinite)); }
  assert.ok(bp[2] > fp[2] * 2, 'the body view stands well back from the face view'); assert.ok(fp[1] > 1.5 && fl[1] > 1 && fl[1] < 2.2, 'the face view looks at the head (the 0.42-scale figure is about 2.2 tall on its platform)');
  assert.ok(bl[1] < 0, 'the body view looks down a little, so the figure stands above the sheet');
  /* the camera no longer comes from createAim(): only its field of view is shared. createAim.test.ts still checks that function on its own */
  assert.ok(tsx.includes("import { CREATE_FOV } from './createAim';") && !/\bcreateAim\(/.test(tsx)); assert.match(tsx, /c\.fov = CREATE_FOV;/);
  /* picking the Body or Style tab steps back to the whole figure */
  assert.ok(tsx.includes("setFace(id !== 'body' && id !== 'style')"));
});

test('the editor: five tabs; the shape sliders are the ones lookCode.ts packs (one whole step from -4 to 4), split between Head and Body', () => {
  const tabs = /const TABS = \[(.+)\] as const;/.exec(tsx); assert.ok(tabs);
  assert.deepEqual([...tabs![1].matchAll(/\['([a-z]+)'/g)].map((m) => m[1]), ['head', 'hair', 'skin', 'body', 'style']);
  assert.match(tsx, /SHAPES\.filter\(\(sh\) => sh\.tab === tab\)\.map\(/);
  assert.match(tsx, /<input type="range" min=\{-4\} max=\{4\} step=\{1\} value=\{l\[sh\.k\]\} aria-label=\{sh\.name\} onChange=\{\(e\) => pick\(sh\.k, \+e\.target\.value\)\} \/>/);
  assert.deepEqual(uniq(SHAPES.map((s) => s.tab)), ['body', 'head'], 'every slider lands on a tab that draws sliders');
  for (const s of SHAPES) assert.ok(s.name && s.lo && s.hi, s.k + ': a name and both end labels');
  /* every change goes through one place, so undo and the saved look stay in step */
  assert.match(tsx, /const pick = \(k: keyof Look, i: number\) => change\(packLook\(\{ \.\.\.l, \[k\]: i \}\)\);/);
  /* the old helpers are not part of the page any more (the files NameHelp.tsx and LookExtras.tsx are left in place, unused) */
  assert.ok(!/from '\.\/NameHelp'|from '\.\/LookExtras'/.test(tsx));
});

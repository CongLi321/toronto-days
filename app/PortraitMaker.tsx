'use client';
// 拍头像的地方（放在主画面的画布里，不另开一个画布）：有人要某个长相的头像，就把那个小人摆进一个单独的小场景，
// 用主渲染器往一块离屏的画布上画一张上半身，读出像素存成图片，再把小人撤掉。一次拍一张。
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import Person from './Person';
import { donePortrait, usePortraitJob } from './portrait';
import { framePortrait } from './portraitCamera';

// The share poster draws the portrait at 240 px before encoding the JPEG.
const SIZE = 320;
/** 线性亮度 → 屏幕上的亮度（往离屏画布上画的时候渲染器不做这一步，这里补上） */
const GAMMA = (() => { const t = new Uint8Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; t[i] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); } return t; })();

export default function PortraitMaker() {
  const job = usePortraitJob(); const gl = useThree((s) => s.gl);
  const stage = useMemo(() => {
    const scene = new THREE.Scene(); scene.add(new THREE.AmbientLight('#ffffff', 1.5));
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(1.6, 2.6, 3); scene.add(key);
    const fill = new THREE.DirectionalLight('#cfe3ff', 0.8); fill.position.set(-2, 1.5, 1.5); scene.add(fill);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10);
    const rt = new THREE.WebGLRenderTarget(SIZE, SIZE);
    return { scene, cam, rt };
  }, []);
  useEffect(() => () => stage.rt.dispose(), [stage]);
  const frames = useRef(0), waited = useRef(0);
  useEffect(() => { frames.current = 0; waited.current = 0; }, [job]);
  useFrame(() => {
    if (job === null) return;
    /* 等小人的模型进了场、动作摆好（等几帧），再拍；等太久（模型没加载出来）就跳过这一张 */
    const head = stage.scene.getObjectByName('Head');
    if (!head) { if (++waited.current > 600) donePortrait(job, ''); return; }
    if (++frames.current < 10) return;
    const prev = gl.getRenderTarget(), col = new THREE.Color(); gl.getClearColor(col); const alpha = gl.getClearAlpha();
    let url = '';
    try {
      framePortrait(stage.cam, head, job);
      gl.setRenderTarget(stage.rt); gl.setClearColor(0x000000, 0); gl.clear(); gl.render(stage.scene, stage.cam);
      const buf = new Uint8Array(SIZE * SIZE * 4); gl.readRenderTargetPixels(stage.rt, 0, 0, SIZE, SIZE, buf);
      const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d')!, img = g.createImageData(SIZE, SIZE);
      /* 读出来的图是上下颠倒的，亮度也是线性的：一行一行翻过来，顺手换成屏幕上的亮度 */
      for (let y = 0; y < SIZE; y++) { const src = (SIZE - 1 - y) * SIZE * 4, dst = y * SIZE * 4; for (let x = 0; x < SIZE * 4; x += 4) { img.data[dst + x] = GAMMA[buf[src + x]]; img.data[dst + x + 1] = GAMMA[buf[src + x + 1]]; img.data[dst + x + 2] = GAMMA[buf[src + x + 2]]; img.data[dst + x + 3] = buf[src + x + 3]; } }
      g.putImageData(img, 0, 0); url = c.toDataURL('image/png');
    } catch { url = ''; }
    gl.setRenderTarget(prev); gl.setClearColor(col, alpha);
    donePortrait(job, url);
  });
  if (job === null) return null;
  return createPortal(<Suspense fallback={null}><Person key={job} look={job} anim="Idle" blob={false} /></Suspense>, stage.scene);
}

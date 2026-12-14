// 管理后台和实时服务器之间的连接：每个请求带一个编号，回来的时候按编号对上。
// 单独放一个文件、不碰 React：测试里可以拿一个假的 WebSocket 来跑（app/adminLink.test.ts）。

import { cityTransport } from '../cityTransport';
export type Reply = { ok: boolean; msg?: string; [k: string]: unknown };
/** 用到的那一小部分 WebSocket */
export interface Sock {
  readyState: number; send(data: string): void; close(): void;
  onopen: (() => void) | null; onmessage: ((e: { data: unknown }) => void) | null; onclose: (() => void) | null; onerror: (() => void) | null;
}

export class Link {
  private ws: Sock | null = null; private seq = 0; private closed = false; private silent = 0;
  private wait = new Map<string, { res: (r: Reply) => void; timer: ReturnType<typeof setTimeout> }>();
  /** 连接断着的时候点的操作先排在这里（请求编号 → 怎么发），连上以后发出去 */
  private queue = new Map<string, () => void>(); private retry: ReturnType<typeof setTimeout> | null = null;
  constructor(private url: string, private token: string, private onState: (s: 'on' | 'off') => void, private onDead: () => void,
    private make: (url: string) => Sock = (u) => cityTransport(u) as unknown as Sock) { this.open(); }
  private open() {
    if (this.closed) return; let ws: Sock;
    try { ws = this.make(this.url); } catch { this.retry = setTimeout(() => this.open(), 3000); return; }
    this.ws = ws;
    ws.onopen = () => { this.onState('on'); const q = [...this.queue.values()]; this.queue.clear(); q.forEach((f) => f()); };
    ws.onmessage = (e) => {
      let m: Reply & { t?: string; rid?: string }; try { m = JSON.parse(String(e.data)); } catch { return; }
      if (!m || m.t !== 'admin' || typeof m.rid !== 'string') return; const w = this.wait.get(m.rid); if (!w) return;
      clearTimeout(w.timer); this.wait.delete(m.rid); this.silent = 0;
      if (m.ok && m.op === 'session.open' && typeof m.session === 'string') this.token = m.session;
      w.res(m);
      if (m.expired) this.onDead();
    };
    ws.onclose = () => { if (this.ws === ws) this.ws = null; this.onState('off'); if (!this.closed) this.retry = setTimeout(() => this.open(), 2500); };
    ws.onerror = () => { /* onclose 会跟着来 */ };
  }
  /** 发一个操作。服务器对错的口令一个字都不回，所以“连着两次没回应”就当登录失效，停下来，免得一直发、把这个地址锁住 */
  call(op: string, args: Record<string, unknown> = {}, ms = 8000): Promise<Reply> {
    return new Promise((res) => {
      if (this.closed) return res({ ok: false, msg: 'Logged out' });
      const rid = 'a' + ++this.seq;
      /* 口令、操作名、编号写在参数后面：参数里就算带了同名的东西也盖不掉它们 */
      const go = () => { try { this.ws!.send(JSON.stringify({ ...args, t: 'admin', token: this.token, op, rid })); } catch { /* 等超时 */ } };
      const timer = setTimeout(() => {
        this.wait.delete(rid);
        /* 还排着队没发出去的一起作废。这时已经告诉操作的人“没成功”了；要是过一会儿连上了再悄悄补发，
           就成了一次他不知道的封号、公告或者删除 */
        this.queue.delete(rid);
        const up = !!this.ws && this.ws.readyState === 1;
        if (up && ++this.silent >= 2) this.onDead();
        res({ ok: false, msg: up ? 'The server didn\'t respond' : 'Can\'t reach the server' });
      }, ms);
      this.wait.set(rid, { res, timer });
      if (this.ws && this.ws.readyState === 1) go(); else this.queue.set(rid, go);
    });
  }
  close() {
    this.closed = true; if (this.retry) clearTimeout(this.retry); try { this.ws?.close(); } catch { /* 已断开 */ }
    for (const w of this.wait.values()) { clearTimeout(w.timer); w.res({ ok: false, msg: 'Logged out' }); }
    this.wait.clear(); this.queue.clear();
  }
}

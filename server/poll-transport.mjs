import { randomBytes } from 'node:crypto';
import { connect } from 'node:net';
import WebSocket from 'ws';

// Keep sessions in the single realtime process, independent of Passenger workers.
// The internal socket still enforces all game authentication, IP and message rules.
export function makePollTransport({socketPath, origins, clientIp, holdMs = 5000, idleMs = 45000}) {
  const sessions = new Map();
  const limit = 2 * 1024 * 1024;
  function drop(s) {
    sessions.delete(s.id);
    clearTimeout(s.expire);
    s.socket.terminate();
    s.wake?.();
  }
  function touch(s) {
    clearTimeout(s.expire);
    s.expire = setTimeout(() => drop(s), idleMs);
    s.expire.unref();
  }
  return async function poll(req, res) {
    const origin = req.headers.origin;
    const reply = (status, body = {}) => {
      if (!res.destroyed && !res.writableEnded) {
        res.writeHead(status, {'content-type':'application/json', 'cache-control':'private, no-store', vary:'Origin'});
        res.end(JSON.stringify(body));
      }
    };
    if (!socketPath || !origins.includes(origin)) return reply(403);
    res.setHeader('access-control-allow-origin', origin);
    if (req.method !== 'POST') return reply(405);
    let data;
    try {
      let bytes = 0;
      const chunks = [];
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > limit) return reply(413);
        chunks.push(chunk);
      }
      data = JSON.parse(Buffer.concat(chunks).toString());
    } catch { return reply(400); }
    if (!data || typeof data.op !== 'string') return reply(400);
    const ip = clientIp(req);
    if (data.op === 'open') {
      if (sessions.size >= 3000) return reply(503);
      const id = randomBytes(32).toString('hex');
      const socket = new WebSocket('ws://localhost/ws', {
        createConnection: () => connect(socketPath),
        origin, headers: {'x-forwarded-for':ip}, handshakeTimeout:4000, perMessageDeflate:false
      });
      const s = {id, socket, origin, ip, messages:[], bytes:0, code:0, wake:null};
      sessions.set(id,s);
      touch(s);
      socket.once('open', () => reply(200,{id}));
      socket.on('error', () => { if (!res.headersSent) reply(503); });
      socket.on('close', code => {
        s.code = code || 1006;
        if (!res.headersSent) { reply(503); drop(s); }
        s.wake?.();
      });
      socket.on('message', buf => {
        s.bytes += buf.length;
        if (s.bytes > limit || s.messages.length >= 512) return drop(s);
        s.messages.push(buf.toString());
        s.wake?.();
      });
      return;
    }
    const s = sessions.get(data.id);
    if (!s || s.origin !== origin || s.ip !== ip) return reply(410);
    touch(s);
    if (data.op === 'close') { drop(s); return reply(200); }
    if (data.op === 'send') {
      if (s.code) return reply(200); // Deliver the final message and close code via read.
      if (!Array.isArray(data.messages) || !data.messages.length || data.messages.length > 64 ||
          data.messages.some(m => typeof m !== 'string' || Buffer.byteLength(m) > 600*1024)) return reply(400);
      if (s.socket.readyState !== WebSocket.OPEN || s.socket.bufferedAmount > limit) return reply(503);
      for (const message of data.messages) s.socket.send(message);
      return reply(200);
    }
    if (data.op !== 'read') return reply(400);
    if (s.wake) return reply(409);
    let timer, scheduled = false;
    const flush = () => {
      clearTimeout(timer);
      s.wake = null;
      if (res.destroyed || res.writableEnded) return;
      reply(200,{messages:s.messages,code:s.code});
      s.messages = [];
      s.bytes = 0;
      if (s.code) drop(s);
    };
    // Coalesce bursts such as the initial city snapshot and presence updates.
    const wake = () => {
      if (scheduled) return;
      scheduled = true;
      clearTimeout(timer);
      timer = setTimeout(flush, 35);
    };
    s.wake = wake;
    timer = setTimeout(flush, s.messages.length || s.code ? 0 : holdMs);
    res.once('close', () => { clearTimeout(timer); if (s.wake === wake) s.wake = null; });
  };
}

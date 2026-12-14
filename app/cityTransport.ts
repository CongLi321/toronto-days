// Shared Apache hosting strips the WebSocket upgrade. Use the same game
// protocol over HTTPS there. Other hosts keep native WebSockets.
export function cityTransport(url: string) {
  const target = new URL(url);
  if (target.hostname !== 'torontodays.com' || target.protocol !== 'wss:') return new WebSocket(url);
  target.protocol = 'https:';
  target.searchParams.set('transport', 'poll');
  return new PollSocket(target.href);
}

export class PollSocket {
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: {data: string}) => void) | null = null;
  onclose: ((event: {code: number}) => void) | null = null;
  onerror: (() => void) | null = null;
  private id = '';
  private queue: string[] = [];
  private sending = false;
  private stop = new AbortController();

  constructor(private url: string) { void this.run(); }

  private async post(op: string, messages?: string[]) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    this.stop.signal.addEventListener('abort', abort, {once:true});
    const timer = setTimeout(abort, 18000);
    try {
      const response = await fetch(this.url, {
        method:'POST', credentials:'omit', cache:'no-store', redirect:'error',
        body:JSON.stringify({op, id:this.id, messages}), signal:controller.signal,
      });
      if (!response.ok) throw new Error('City connection unavailable');
      return await response.json();
    } finally {
      clearTimeout(timer);
      this.stop.signal.removeEventListener('abort', abort);
    }
  }

  private async run() {
    try {
      const {id} = await this.post('open');
      if (this.stop.signal.aborted) return;
      if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) throw new Error('Invalid session');
      this.id = id;
      this.readyState = 1;
      this.onopen?.();
      while (!this.stop.signal.aborted) {
        const {messages, code} = await this.post('read');
        for (const data of messages) this.onmessage?.({data});
        if (code) { this.finish(code); return; }
      }
    } catch { this.finish(1006); }
  }

  send(data: string) {
    if (this.readyState !== 1) throw new Error('Disconnected');
    if (this.queue.length >= 256) { this.finish(1006); return; }
    this.queue.push(data);
    if (!this.sending) void this.flush();
  }

  private async flush() {
    this.sending = true;
    try {
      while (this.queue.length && !this.stop.signal.aborted) {
        // Serialize batches. Never retry an ambiguous payment or chat submission.
        const batch = [this.queue.shift()!];
        let length = batch[0].length;
        while (this.queue.length && batch.length < 64 && length + this.queue[0].length < 160000) {
          length += this.queue[0].length;
          batch.push(this.queue.shift()!);
        }
        await this.post('send', batch);
        await new Promise(resolve => setTimeout(resolve, 90));
      }
    } catch { this.finish(1006); }
    finally { this.sending = false; }
  }

  close() { this.finish(1000); }

  private finish(code: number) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.stop.abort();
    this.queue = [];
    if (this.id) {
      void fetch(this.url, {method:'POST', credentials:'omit', redirect:'error', keepalive:true,
        body:JSON.stringify({op:'close', id:this.id})}).catch(() => {});
    }
    this.onclose?.({code});
  }
}

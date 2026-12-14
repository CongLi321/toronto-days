'use client';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import Face from '../Face';
import './conversation.css';

export function ContactHeader({ name, sub, look, back, actions }: {
  name: string; sub: string; look: number; back: () => void; actions?: ReactNode;
}) {
  return <header className="ph-head thread-head">
    <button className="ph-back" aria-label="Back to Messages" onClick={back}>‹</button>
    <Face look={look} name={name} className="thread-face"/>
    <div className="ph-title"><b>{name}</b><small>{sub}</small></div>
    {actions && <div className="ph-right">{actions}</div>}
  </header>;
}

export function EmptyConversation({ name, look, detail }: { name: string; look: number; detail: string }) {
  return <div className="thread-empty">
    <div className="thread-postcard">
      <div className="thread-photo" aria-hidden="true"/>
      <Face look={look} name={name} className="thread-portrait"/>
      <strong>{name}</strong><span>{detail}</span>
    </div>
    <small>No messages yet</small>
  </div>;
}

export function Composer({ value, change, send, limit, disabled, actions, label = 'Message' }: {
  value: string; change: (s: string) => void; send: () => void; limit: number;
  disabled?: boolean; actions?: ReactNode; label?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = ref.current;
    if (field) {
      field.style.height = 'auto';
      field.style.height = Math.min(field.scrollHeight + 2, 88) + 'px';
    }
  }, [value]);
  const ready = !disabled && !!value.trim();
  return <form className="inbar thread-compose" onSubmit={e => { e.preventDefault(); if (ready) send(); }}>
    {actions}
    <textarea ref={ref} rows={1} aria-label={label} placeholder="Message…" autoComplete="off" enterKeyHint="send"
      value={value} maxLength={limit} onChange={e => change(e.target.value)}
      onKeyDown={e => {
        if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
        e.preventDefault(); if (ready) send();
      }}/>
    <button className="go" type="submit" aria-label="Send message" title="Send message" disabled={!ready}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>
    </button>
  </form>;
}

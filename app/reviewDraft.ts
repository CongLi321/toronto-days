import { checkText } from '../server/moderation.mjs';

export type DraftVerdict = 'allow' | 'block' | 'unavailable';
export const reviewNotice = (verdict: DraftVerdict) => verdict === 'block'
  ? 'That message cannot be sent. Please keep chat appropriate.'
  : 'Message review is unavailable. Try again shortly.';

export async function reviewDraft(text: string): Promise<DraftVerdict> {
  if (!checkText(text, {max:400}).ok) return 'block';
  try {
    const res = await fetch('/api/chat-review', {
      method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({text}),
      signal: AbortSignal.timeout(12000),
    });
    return res.status === 204 ? 'allow' : res.status === 403 ? 'block' : 'unavailable';
  } catch { return 'unavailable'; }
}

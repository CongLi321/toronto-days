'use client';
import { useRef, useState } from 'react';
import { composerUrl, mediaTarget, socialTargets, type SocialTarget } from './socialLinks';
import './socialTargets.css';
import PlatformPost from './PlatformPost';

type Props = {
  caption: string; link: string; filename: string;
  image?: { url: string; file: File | null };
  linkFirst?: boolean; compact?: boolean; hint?: string;
  onShared?: () => void; onSave?: () => void;
};

export function canShareFile(file: File): boolean {
  try { return typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [file] }); }
  catch { return false; }
}

type PickerProps = Pick<Props, 'caption' | 'link' | 'linkFirst'> & {
  target: SocialTarget | null;
  onSelect: (target: SocialTarget | null) => void;
};

export function PlatformPicker({caption, link, linkFirst, target, onSelect}: PickerProps) {
  return <div className="social-choices" role="group" aria-label="Share Toronto Days">{socialTargets.map(t => {
    const label = 'Share on ' + t.name;
    const icon = <><img src={'/social/' + t.id + '.svg'} alt="" width="17" height="17" />{t.id === 'linkedin' && <span>LinkedIn</span>}</>;
    return linkFirst && !mediaTarget(t.id)
      ? <a key={t.id} data-platform={t.id} aria-label={label} title={label} href={composerUrl(t.id, caption, link)} target="_blank" rel="noopener noreferrer">{icon}</a>
      : <button type="button" key={t.id} data-platform={t.id} aria-label={label} title={label} aria-pressed={target === t.id} onClick={() => onSelect(target === t.id ? null : t.id)}>{icon}</button>;
  })}</div>;
}

export default function SocialTargets({ caption, link, image, filename, linkFirst = false, compact = false, hint, onSave, onShared }: Props) {
  const [target, setTarget] = useState<SocialTarget | null>(null);
  const [feedback, setFeedback] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const name = socialTargets.find(t => t.id === target)?.name;
  const message = caption.includes(link) ? caption : caption + '\n' + link;
  const copy = async () => {
    try { await navigator.clipboard.writeText(message); setFeedback('Caption and link copied.'); }
    catch { field.current?.focus(); field.current?.select(); setFeedback('Select and copy the caption and link.'); }
  };
  return <div className={'social-targets' + (compact ? ' social-compact' : '')}>
    {hint && <p className="share-bonus-hint">{hint}</p>}
    <PlatformPicker caption={caption} link={link} linkFirst={linkFirst} target={target}
      onSelect={id => { setTarget(id); setFeedback(''); }} />
    {target && <section className="social-next" aria-label={'Share on ' + name}>
      <strong>Share on {name}</strong>
      <PlatformPost target={target} caption={caption} link={link} image={image} filename={filename} feedback={setFeedback} />
      <textarea aria-label="Share caption and link" ref={field} value={message} readOnly rows={2} onFocus={e => e.target.select()} />
      <div><button type="button" onClick={() => void copy()}>Copy caption &amp; link</button>
        {image?.file && mediaTarget(target) && canShareFile(image.file) && <button type="button" onClick={async () => {
          try { await navigator.share({files:[image.file!], text:message}); onShared?.(); }
          catch (error) { if (!(error instanceof Error && error.name === 'AbortError')) setFeedback('Use Save image to attach your picture.'); }
        }}>Send with device menu</button>}
        {image && <a href={image.url} download={filename} onClick={onSave}>Save image</a>}

      </div>
      {feedback && <p role="status">{feedback}</p>}
    </section>}
  </div>;
}

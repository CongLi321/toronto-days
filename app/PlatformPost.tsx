'use client';
import ComposerLink, { type ShareImage } from './ComposerLink';
import { socialTargets, type SocialTarget } from './socialLinks';
import { useShareClip } from './useShareClip';

type Props = {target:SocialTarget; caption:string; link:string; image?:ShareImage | null; filename:string; feedback:(message:string)=>void; className?:string; actionOnly?:boolean};
export default function PlatformPost(props:Props) {
  const {target,image,className} = props;
  const clip = useShareClip(target==='tiktok' ? image?.url : undefined);
  const name = socialTargets.find(t=>t.id===target)!.name;
  const help = target==='tiktok' ? clip ? 'Choose the downloaded MP4 in TikTok Studio, then review your post.' :
    clip === undefined && image ? 'Preparing a short video of your card for TikTok Studio…' : 'For a photo post, save the image and choose it in the TikTok app.'
    : target==='instagram' ? 'On Instagram, choose Create, add your downloaded image, then paste your caption.'
    : image ? `Open ${name} with a public preview link to this image. You decide when to post.` : `Review your post on ${name}.`;
  return <>{!props.actionOnly && <p className="sh-hint" aria-live="polite">{help}</p>}
    {target==='tiktok' && image && clip===undefined ? <button type="button" className={className} disabled>Preparing TikTok video…</button>
      : <ComposerLink {...props} clip={clip}/>}</>;
}

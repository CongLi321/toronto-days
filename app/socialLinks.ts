export const socialTargets = [
  { id: 'x', name: 'X' },
  { id: 'tiktok', name: 'TikTok' },
  { id: 'instagram', name: 'Instagram' },
  { id: 'linkedin', name: 'LinkedIn' },
  { id: 'facebook', name: 'Facebook' },
] as const;
export type SocialTarget = typeof socialTargets[number]['id'];
export const mediaTarget = (id: SocialTarget) => id === 'instagram' || id === 'tiktok';

export function composerUrl(target: SocialTarget, caption: string, link: string): string {
  if (target === 'instagram') return 'https://www.instagram.com/';
  if (target === 'tiktok') return 'https://www.tiktok.com/tiktokstudio/upload';
  const dest = new URL(target === 'x' ? 'https://x.com/intent/tweet' : target === 'linkedin' ? 'https://www.linkedin.com/sharing/share-offsite/' : 'https://www.facebook.com/sharer/sharer.php');
  dest.searchParams.set(target === 'facebook' ? 'u' : 'url', link);
  if (target === 'x') dest.searchParams.set('text', caption);
  return dest.href;
}

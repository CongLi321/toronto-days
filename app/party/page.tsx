import type { Metadata, Viewport } from 'next';
import { partyURL } from '../partyTime';
import { PartyInvite } from './PartyInvite';

const title = 'Meet at the TORONTO sign · Toronto Days';
const description = 'A free in-game meetup at Nathan Phillips Square. Join on Friday, December 11, 2026 from 8 to 9 PM Toronto time. Bring a friend or come solo.';
const image = 'https://torontodays.com/promo/toronto-days/first-party.jpg';
export const metadata: Metadata = {
  title, description, alternates:{canonical:partyURL},
  openGraph:{title, description, url:partyURL, siteName:'Toronto Days', images:[{url:image,width:1200,height:630}]},
  twitter:{card:'summary_large_image',title,description,images:[image]}
};
export const viewport: Viewport = { width:'device-width', initialScale:1, maximumScale:5, userScalable:true, themeColor:'#fffaf0' };
export default function Page() {
  return <PartyInvite />;
}

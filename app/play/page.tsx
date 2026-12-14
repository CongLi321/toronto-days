import type { Metadata } from 'next';
import PlayEntry from './PlayEntry';

const title = 'Play Toronto Days';
const description = 'Join your friends in Toronto. Find your neighbourhood, take a photo or play a round in the Toronto Days arcade.';
const image = 'https://torontodays.com/promo/hello-toronto.webp';
export const metadata: Metadata = {
  title, description, robots: { index: false, follow: true },
  openGraph: { type: 'website', siteName: 'Toronto Days', title, description, images: [image] },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
};
export default function Play() { return <PlayEntry />; }

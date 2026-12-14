import type { MetadataRoute } from 'next';
import { sceneImage, stops } from './homeDestinations';
import { logoPath } from './siteBrand';

export default function sitemap(): MetadataRoute.Sitemap {
  const site = 'https://torontodays.com';
  return [
    { url: site + '/', images: [site + logoPath, site + '/promo/hello-toronto.webp', ...stops.map(stop => site + sceneImage(stop.image))] },
    { url: site + '/guide' },
    { url: site + '/privacy' },
  ];
}

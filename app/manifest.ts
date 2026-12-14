import type { MetadataRoute } from 'next';
import { logoPath } from './siteBrand';

// 网页应用清单：让手机浏览器可以把游戏“添加到主屏幕”，打开时全屏、锁定横屏。
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Toronto Days · Toronto Life',
    short_name: 'Toronto Days',
    description: 'A 3D city-life game set in Toronto: explore the city map, work and hustle, rent or buy a home, make friends',
    start_url: '/?source=pwa',
    display: 'standalone',
    orientation: 'landscape',
    background_color: '#2b2540',
    theme_color: '#2b2540',
    lang: 'en-CA',
    categories: ['games', 'social'],
    icons: [
      { src: '/hoodhi-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: logoPath, sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}

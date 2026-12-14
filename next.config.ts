import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // GoDaddy shared hosting limits the number of concurrent worker threads.
  experimental: process.env.HOODHI_SHARED_HOST === '1' ? { cpus: 2 } : {},
  cacheComponents: true,
  partialPrefetching: true,
  // 本项目就是工作区根，避免 Next 把上层旧项目的 lockfile 当成根
  // 开发时允许用 127.0.0.1 打开（和 localhost 是两个来源，方便本机开两个身份互相测试）
  allowedDevOrigins: ['127.0.0.1'],
  // 管理后台：不让别的网站把它嵌进框架里、不带来路、不缓存、不让搜索引擎收录
  async rewrites() {
    return { beforeFiles: [{
      source: '/', has: [{ type: 'host', value: 'app\\.torontodays\\.com' }], destination: '/play',
    }, ...(process.env.NODE_ENV === 'development' ? [{source:'/roommate-api',destination:(process.env.ROOMMATES_DEV_ORIGIN || 'http://127.0.0.1:3001')+'/?roommates=1'}] : [])], afterFiles: [], fallback: [] };
  },
  async redirects() {
    const site = { type: 'host' as const, value: 'torontodays\\.com' };
    return [
      { source:'/roommates', has:[site], destination:'https://app.torontodays.com/roommates', permanent:false },
      { source: '/', has: [{ type: 'host', value: 'app\\.hoodhi\\.com' }], destination: 'https://app.torontodays.com/?restore=previous-domain', permanent: false },
      { source: '/play', has: [{ type: 'host', value: '(?:app\\.)?hoodhi\\.com' }], destination: 'https://app.torontodays.com/?restore=previous-domain', permanent: false },
      // Keep the save bridge, WebSocket endpoint and cached resources on their original hosts.
      ...['hoodhi\\.com', 'www\\.hoodhi\\.com', 'app\\.hoodhi\\.com'].map(host => ({
        source: '/:path((?!legacy-save(?:/|$)|ws(?:/|$)|_next(?:/|$)).*)',
        has: [{ type: 'host' as const, value: host }],
        destination: (host.startsWith('app') ? 'https://app.torontodays.com/' : 'https://torontodays.com/') + ':path',
        permanent: false,
      })),
      { source: '/', has: [site, {type:'query',key:'game'}, {type:'query',key:'room'}], destination:'https://app.torontodays.com/', permanent:false },
      { source: '/', has: [site, {type:'query',key:'source',value:'pwa'}], destination:'https://app.torontodays.com/?source=pwa', permanent:false },
    ];
  },
  async headers() {
    return [{ source: '/admin', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'no-store' },
    ] }];
  },
  turbopack: {
    root: import.meta.dirname,
  },
};

export default nextConfig;

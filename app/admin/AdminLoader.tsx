'use client';
import dynamic from 'next/dynamic';

// 后台只在浏览器里跑（要连 WebSocket、读 sessionStorage），不做服务端渲染
const AdminApp = dynamic(() => import('./AdminApp'), { ssr: false, loading: () => <div className="adm-loading">Admin · Loading…</div> });

export default function AdminLoader() {
  return <AdminApp />;
}

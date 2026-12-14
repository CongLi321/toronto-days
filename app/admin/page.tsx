import type { Metadata } from 'next';
import AdminLoader from './AdminLoader';

// 管理后台：只是一个壳，所有数据都要用口令连到实时服务器才拿得到。不让搜索引擎收录。
export const metadata: Metadata = {
  title: 'Toronto Days · Admin',
  description: 'Admin console for the operations team',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminLoader />;
}

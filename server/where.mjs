// 一栋楼的门牌长什么样：客户端报“我在哪栋楼里”，服务器按它数人。app/buildings.ts 和 server/index.mjs 共用这一份
export const AT_RE = /^(?:p\.[a-z]{2,12}\.[a-z0-9_]{1,24}\.\d{1,2}|s\.[a-z]{2,12}\.\d{1,3}|t\.\d{1,3}\.\d{1,3})$/;

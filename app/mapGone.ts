// 从大地图上撤下来的地名（2026-11-28）。主人说：地标楼太多了；同一种地方全图留一个就行，不要重复的。
// 撤的是两类：只能看、没什么可做的地标楼（丰业广场、奥拉、锦绣、CN 塔……），和已经有一处同类的（第二个会展中心、第二个体育中心、第二个大学……）。
// 代码和资料都留着：CityMap.tsx 里这些地名的那一段照样走一遍（随机数序列不变，别的东西的位置不受影响），只是不画、不挂牌子。
// 想放回来：把名字从这里拿掉，再到 spots.ts 的 REMOVED_SPOTS 里把对应的编号拿掉。
export const GONE = new Set<string>([
  'Scotia Plaza', 'Aura Tower', 'Splendid China Mall', 'Humber Bay Arch Bridge', 'One Lakeview', 'King West', 'Mississauga City Centre', 'Humber Bay',   // 只能看的楼和楼群
  'Yonge-Eglinton Centre', 'Pan Am Centre', 'International Centre', 'Billy Bishop Airport', 'York University', 'Downsview Aircraft Plant', 'Downsview Tech Park', 'Pickering Nuclear Station', 'Office Tower', // 同一种地方已经有一处了
  'St. James Town', 'Scarborough Rentals', // 老街区只挂一个牌子（帕克代尔），另外两片老公寓还在，只是不再各挂一个名字
]);

// 能卖钱的广告位（服务器和网页共用同一份）。
// 每个广告位有一个不变的 id；rate 是“建议刊例价（元 / 天）”，只是后台填价钱时的参考，可以随便改，系统不按它收钱。
// 这里只管“哪些位置能放广告”；一条广告投在哪、投多久、收多少钱，是后台里的“投放”。

/** 有街口横幅广告位的片区（水牛城那条街招牌伸到路中间，不挂横幅） */
export const STREET_SLOTS = [
  ['village', 'Parkdale'], ['hqb', 'Pacific Mall'], ['tech', 'Liberty Village'], ['cbd', 'Financial District'], ['bay', 'Harbourfront'], ['dongmen', 'St. Lawrence Market'],
  ['longhua', 'North York'], ['meisha', 'Woodbine Beach'], ['shekou', 'Port Credit'], ['oct', 'Casa Loma'], ['airport', 'Pearson Airport'], ['dapeng', 'Pickering'],
  ['dafen', 'Guild Park'], ['nantou', 'Distillery District'], ['zhongying', 'Chinatown'], ['gankeng', 'Unionville Main St'], ['shuibei', 'Little India'], ['yantian', 'Port Lands'],
];

/* 2026-11-28 (owner: "not enough billboards"): the scenery boards became bookable too. When nothing is booked they keep showing the game's own house ads (billboards.ts).
   The ids below must match app/billboards.ts: MAP_BILLBOARDS ids, and every street's first building board and its bus shelter (billboards.test.ts checks both ways) */
/** The billboards on masts and rooftops of the city map: [board id in billboards.ts, where it stands] */
export const MAP_BB_SLOTS = [
  ['hw401.ny', 'Highway 401, North York'], ['hw401.sc', 'Highway 401, Scarborough'], ['gard.w', 'Gardiner Expy, by Exhibition Place'], ['gard.e', 'Gardiner Expy, East Bayfront'],
  ['dvp', 'Don Valley Pkwy'], ['hw427', 'Highway 427, to Pearson'], ['qew', 'QEW, Mississauga'], ['oakville', 'QEW, Oakville'], ['mississauga', 'Mississauga'], ['oshawa', 'Highway 401, Oshawa'],
  ['hw401.w', 'West Toronto, Highway 401'],
  ['scarborough.n', 'North Scarborough'],
  ['gard.park', 'West Gardiner'],
  ['markham.e', 'East Markham'],
  ['miss.n', 'North Mississauga'],
  ['durham.w', 'Durham, west approach'],
  ['pacific', 'by Pacific Mall'], ['yonge', 'Yonge St at the 401'], ['yds.e', 'Yonge-Dundas Square, east rooftop'], ['yds.s', 'Yonge-Dundas Square, south-east rooftop'], ['bloor', 'Bloor St E rooftop'], ['queen', 'Queen St E rooftop'],
];
/** Streets with a board on a building (all of them, Buffalo included) and streets with a bus-shelter ad panel (the ones with a sidewalk) */
export const BOARD_STREETS = [...STREET_SLOTS, ['hk', 'Buffalo, USA']];
export const SHELTER_STREETS = BOARD_STREETS.filter(([id]) => !['meisha', 'nantou'].includes(id));

/* 2026-11-29 (owner: "more billboards"): every place you enter has billboards round its pad now (app/SceneBoards.tsx); the big one at the back left can be booked.
   One per district that opens into a scene (every street but Chinatown, which is still a street with its own banner and boards) and per landmark with a pad (not the CN Tower deck, 350 m up) */
export const SCENE_SLOTS = [...BOARD_STREETS.filter(([id]) => id !== 'zhongying'), ['chunjian', 'Rogers Centre'], ['szu', 'University of Toronto'], ['fitness', '24h Gym'], ['ballcourt', 'Christie Pits'], ['bankhall', 'Bay Street Bank'], ['hospital', 'Sunnybrook Hospital']];

export const AD_SLOTS = [
  { id: 'map.civic', group: 'City map', name: 'Nathan Phillips Square · Citywide Big Screen', rate: 300, note: 'Dead centre of the city map, the first thing players see; rotates with ad lines booked by players' },
  { id: 'map.ave.c', group: 'City map', name: 'Bloor St · Downtown Billboard', rate: 150, note: 'A tall roadside billboard in the Downtown core' },
  { id: 'map.ave.w', group: 'City map', name: 'Bloor St · Etobicoke Billboard', rate: 120, note: 'By the road around Parkdale and the west end' },
  { id: 'map.ave.e', group: 'City map', name: 'Bloor St · East York Billboard', rate: 120, note: 'By the road between Pacific Mall and St. Lawrence' },
  { id: 'map.bay', group: 'City map', name: 'Lake Ontario · Lakeshore Sign', rate: 100, note: 'Next to Harbourfront' },
  { id: 'map.airport', group: 'City map', name: 'Airport · Welcome Sign', rate: 100, note: 'East side of Pearson Airport' },
  ...STREET_SLOTS.map(([id, name]) => ({ id: 'street.' + id, group: 'Street', name: name + ' · Street Banner', rate: 60, note: 'Hangs right overhead as players walk into the street' })),
  ...MAP_BB_SLOTS.map(([id, where]) => ({ id: 'map.bb.' + id, group: 'Map billboards', name: where + ' · Billboard', rate: 70, note: 'A billboard on a mast or a rooftop on the city map' })),
  ...BOARD_STREETS.map(([id, name]) => ({ id: 'street.' + id + '.board', group: 'Street boards', name: name + ' · Building Board', rate: 40, note: 'The first board on a building along the street (rooftop or wall), also shown in power-saving mode' })),
  ...SHELTER_STREETS.map(([id, name]) => ({ id: 'street.' + id + '.shelter', group: 'Bus shelters', name: name + ' · Bus Shelter Panel', rate: 30, note: 'The ad panel at the end of the bus shelter on the sidewalk, at eye level' })),
  ...SCENE_SLOTS.map(([id, name]) => ({ id: 'scene.' + id, group: 'Scene billboards', name: name + ' · Billboard by the Place', rate: 50, note: 'The big billboard on a mast beside the place itself: in view the whole time a player is there' })),
  { id: 'feed', group: 'Phone', name: 'Little Orange Book · Feed', rate: 80, note: 'One post slotted into the feed, labelled "Ad"' },
];

/** 后台里能选的广告类别。医疗、药品、保健品、金融理财、烟酒这些有专门的法律要求，这里不提供，要投得先过法务 */
export const AD_CATS = ['Food & Drink', 'Retail', 'Local Services', 'Education', 'Jobs', 'Electronics', 'Auto', 'Real Estate', 'Travel & Culture', 'Games', 'Non-profit', 'Other'];

const BY_ID = new Map(AD_SLOTS.map((s) => [s.id, s]));
export const slotOf = (id) => BY_ID.get(String(id)) || null;

/**
 * 这个广告位现在轮到哪一条。同一个位置同时有几条在投的话，每 seconds 秒换一条（所有人在同一时刻看到的是同一条）。
 * @template {{slots: string[]}} T
 * @param {T[]} list 正在投放的广告
 * @param {string} slot 广告位 id
 * @param {number} t 现在的时间（毫秒）
 * @returns {T | null}
 */
export function pickPromo(list, slot, t = Date.now(), seconds = 20) {
  const here = (Array.isArray(list) ? list : []).filter((p) => p && Array.isArray(p.slots) && p.slots.includes(slot));
  if (!here.length) return null;
  return here[Math.floor(t / (seconds * 1000)) % here.length];
}

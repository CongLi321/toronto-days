// The stamp album: three sets — walk the districts, go through the doors, visit the markers on the city map.
// key 的写法：d:片区 / p:片区:场所 / m:地图上的地标名

export interface Stamp { key: string; name: string; icon: string; hint: string; fact: string }
export interface StampSet { id: string; name: string; reward: number; stamps: Stamp[] }

export const ALBUM: StampSet[] = [
  { id: 'district', name: 'All Around Toronto', reward: 700, stamps: [
    { key: 'd:village', name: 'Parkdale', icon: '🏘️', hint: 'Take a walk around Parkdale', fact: 'Old walk-ups and rooming houses: a newcomer\'s first stop.' },
    { key: 'd:hqb', name: 'Pacific Mall', icon: '🔌', hint: 'Take a walk around Pacific Mall', fact: 'A maze of tiny booths in Markham. Plenty of bosses started out behind one small counter here.' },
    { key: 'd:tech', name: 'Liberty Village', icon: '💻', hint: 'Take a walk around Liberty Village', fact: 'Ten at night and the office lights are still on.' },
    { key: 'd:cbd', name: 'Financial District', icon: '🏙️', hint: 'Take a walk around the downtown core', fact: 'City Hall\'s two curved towers wrap around the council chamber like a pair of cupped hands.' },
    { key: 'd:bay', name: 'Harbourfront', icon: '🌊', hint: 'Take a walk along Harbourfront', fact: 'Kilometres of waterfront trail. On a clear day you can see across the lake toward the US side.' },
    { key: 'd:dongmen', name: 'St. Lawrence Market', icon: '🧀', hint: 'Take a walk around St. Lawrence', fact: 'The old heart of Toronto: there has been a market here for over two hundred years.' },
    { key: 'd:longhua', name: 'North York', icon: '🏢', hint: 'Take a walk around North York', fact: 'North York Centre: condo towers along Yonge, Mel Lastman Square, Korean restaurants, the job centre and Finch Station.' },
    { key: 'd:meisha', name: 'Woodbine Beach', icon: '🏖️', hint: 'Take a walk along Woodbine Beach', fact: 'A free beach on the lake. On long weekends there are more people than sand.' },
    { key: 'd:oct', name: 'Casa Loma', icon: '🏰', hint: 'Take a walk around Casa Loma', fact: 'A real castle on a hill above the city, with its old stables, the Spadina Museum next door and the Baldwin Steps climbing up to it.' },
    { key: 'd:airport', name: 'Pearson Airport', icon: '✈️', hint: 'Take a walk around the airport', fact: 'A lot of Toronto stories start at the arrivals gate here.' },
    { key: 'd:dafen', name: 'Guild Park', icon: '🎨', hint: 'Take a walk around the Guild', fact: 'An artists\' colony on the Scarborough shore since the 1930s. Its gardens hold columns and arches saved from demolished Toronto buildings.' },
    { key: 'd:nantou', name: 'Distillery District', icon: '🧱', hint: 'Take a walk around the Distillery District', fact: 'A Victorian whisky distillery that dates back to the 1830s. Anyone who says Toronto has no old buildings hasn\'t been here.' },
    { key: 'd:zhongying', name: 'Chinatown', icon: '🪧', hint: 'Take a walk around Chinatown', fact: 'Spadina and Dundas: generations of newcomers have opened shops here, and the signs come in two languages.' },
    { key: 'd:gankeng', name: 'Unionville Main St', icon: '👒', hint: 'Take a walk around Unionville', fact: 'An old village in Markham with a historic main street; now a weekend spot for strolling with the kids and taking photos.' },
    { key: 'd:shuibei', name: 'Little India', icon: '💍', hint: 'Take a walk around Little India', fact: 'The Gerrard India Bazaar in the east end: a strip of gold and jewellery shops, sari stores and sweets.' },
    { key: 'd:yantian', name: 'Port Lands', icon: '🦐', hint: 'Take a walk around the Port Lands', fact: 'The city\'s old industrial port: silos, the ship channel, and a fish market where the catch goes straight to the fryer.' },
    { key: 'd:dapeng', name: 'Pickering', icon: '🏡', hint: 'Take a walk around Pickering', fact: 'A heritage village main street at the far east end of the map, with the lake just to the south.' },
    { key: 'd:shekou', name: 'Port Credit', icon: '⚓', hint: 'Take a walk around Port Credit', fact: 'An old harbour village at the mouth of the Credit River, with a lighthouse by the pier.' },
  ] },
  /* 2026-11-27, the enter budget (budget.ts): a stamp is only for somewhere you can actually go into — a door on a street (p:), or a marker on the city map (m:).
     The old sets for towers and far-off places you could only tap and look at ("Skyline", "Around the 905", "A Few More Steps") went with those markers. */
  { id: 'place', name: 'Through the Door', reward: 1000, stamps: [
    { key: 'p:hqb:market', name: 'Electronics Booths', icon: '📟', hint: 'Pacific Mall: go in among the electronics booths', fact: 'Whatever part you\'re missing, you can find it here.' },
    { key: 'p:tech:office', name: 'Liberty St Tech Offices', icon: '🏢', hint: 'Liberty Village: go into the tech offices in the old factory', fact: 'The café downstairs has a long lineup at nine every morning.' },
    { key: 'p:cbd:civic', name: 'City Hall', icon: '🏛️', hint: 'Downtown: go into the service hall', fact: 'In the game, immigration paperwork and permits all get done at this counter.' },
    { key: 'p:cbd:school', name: 'Adult Learning Centre', icon: '🎓', hint: 'Downtown: go into the Adult Learning Centre', fact: 'Evening classes for adults: English, high school credits, college courses. A lot of new careers start in these rooms.' },
    { key: 'p:bay:seaside', name: 'Lake Lookout', icon: '🌅', hint: 'Harbourfront: go out to the lake lookout by the bike rental', fact: 'Sailboats, the island ferry, and on a clear day the far shore of the lake.' },
    { key: 'p:bay:fishing', name: 'Fishing Deck', icon: '🎣', hint: 'Harbourfront: walk out onto the fishing deck', fact: 'One rod each, and keep your line clear of the tour boats.' },
    { key: 'p:dongmen:port', name: 'Union Station', icon: '🛂', hint: 'St. Lawrence: go to Union Station', fact: 'Canada\'s busiest transit hub, and where the cross-border bus leaves from.' },
    { key: 'p:dongmen:snack', name: 'St. Lawrence Market Hall', icon: '🧺', hint: 'St. Lawrence: go into the market hall', fact: 'There has been a market on this block since 1803. Farmers still drive in before dawn with apples, cheese, honey and bread.' },
    { key: 'p:longhua:sanhe', name: 'North York Job Centre', icon: '🧾', hint: 'North York: go into the North York Job Centre', fact: '"Cash at the end of the day": a lot of people first heard those words here.' },
    { key: 'p:meisha:beach', name: 'Woodbine Beach Shore', icon: '🏝️', hint: 'Woodbine Beach: walk out onto the sand', fact: 'A long sweep of sand with rows of volleyball nets and a boardwalk behind it.' },
    { key: 'p:dongmen:mcd', name: 'McDonald\'s', icon: '🍔', hint: 'St. Lawrence: visit the burger counter', fact: 'A tray of fries for the walk home.' },
    { key: 'p:shekou:cruise', name: 'Harbour Cruises', icon: '🚢', hint: 'Port Credit: go to the Harbour Cruises dock', fact: 'The harbour where the Credit River meets the lake. Boats have tied up here for generations.' },
    { key: 'p:oct:themepark', name: 'Casa Loma', icon: '🎆', hint: 'Casa Loma: go into the castle', fact: 'The name is Spanish for "hill house": a real castle in the middle of the city.' },
    { key: 'p:airport:checkin', name: 'Terminal 1', icon: '🛫', hint: 'Airport: go into the departures hall', fact: 'High ceilings and walls of glass. For a lot of newcomers, this hall is the first room they see in Canada.' },
    { key: 'p:dafen:artshop', name: 'Guild Studios', icon: '🖼️', hint: 'Guild Park: go into an artist\'s open studio', fact: 'Artists and craftspeople have lived and worked here since the 1930s.' },
    { key: 'p:cathedral:sp_cathedral', name: 'Church visit', icon: '⛪', hint: 'Visit Transfiguration Cathedral in Markham', fact: 'Three gilded domes rise above Cathedral High Street.' },
    { key: 'p:gankeng:hatshop', name: 'Village Hat Shop', icon: '👒', hint: 'Visit the hat shop on Unionville Main Street', fact: 'A ribbon, a woven brim and a little steam to give it shape.' },
    { key: 'p:shuibei:goldmkt', name: 'Little India\'s Gold Counters', icon: '⚖️', hint: 'Little India: go into the gold jewellers', fact: 'Gold here is sold by the gram: the gram price plus a making charge. Bridal sets fill the windows all along Gerrard.' },
    { key: 'p:yantian:fishmkt', name: 'Fish Market', icon: '🐟', hint: 'Port Lands: go into the fish market', fact: 'Buy at the market, get it cooked next door: that\'s been the rule on this street for decades.' },
    { key: 'p:dapeng:inn', name: 'Village Inn', icon: '🛏️', hint: 'Pickering: go into the Village Inn', fact: 'A bed-and-breakfast on the old Kingston Road, the stagecoach route east out of Toronto.' },
    { key: 'p:shekou:bar', name: 'The Donegal Arms', icon: '🍺', hint: 'Port Credit: visit the pub on Lakeshore Road East', fact: 'The long wooden bar faces shelves of Irish whiskey and rows of brass taps.' },
    { key: 'p:hk:hkshop', name: 'Buffalo Drugstore', icon: '🛍️', hint: 'Buffalo: browse the drugstore', fact: 'The postcard rack stands by the checkout.' },
  ] },
  { id: 'skyline', name: 'On the Map', reward: 800, stamps: [
    { key: 'm:CN Tower', name: 'CN Tower', icon: '🗼', hint: 'Tap it on the city map and go up', fact: '553 m, finished in 1976, and the world\'s tallest free-standing structure for over thirty years. It stands right by Lake Ontario.' },
    { key: 'm:Rogers Centre', name: 'Rogers Centre', icon: '⚾', hint: 'Tap it on the city map and catch a game', fact: 'Opened in 1989 as SkyDome, with the world\'s first fully retractable stadium roof. Home of the Blue Jays.' },
    { key: 'm:University of Toronto', name: 'University of Toronto', icon: '🎓', hint: 'Tap it on the city map and sit in on a lecture', fact: 'Founded in 1827: old stone colleges around a green lawn, right downtown.' },
    { key: 'm:24h Gym', name: 'GoodLife Fitness', icon: '🏋️', hint: 'Tap it on the city map, up in North York', fact: 'Racks of dumbbells and a row of treadmills behind the glass, lights still on at midnight.' },
    { key: 'm:Christie Pits', name: 'Christie Pits', icon: '🏀', hint: 'Tap it on the city map, west of midtown', fact: 'A big bowl of a park on Bloor West: ball diamonds, a pool, and basketball courts where the game goes on until the lights go out.' },
    { key: 'm:Bay Street Bank', name: 'Bay Street Bank', icon: '🏦', hint: 'Tap it on the city map, out in Mississauga', fact: 'Teller counters, a ticket machine and a row of ATMs: the same bank as the one on your phone.' },
    { key: 'm:Sunnybrook Hospital', name: 'Sunnybrook Hospital', icon: '🏥', hint: 'Tap it on the city map, east of midtown', fact: 'One of the biggest hospitals in the country. Bring your health card and something to read.' },
    { key: 'm:Casa Loma', name: 'Casa Loma', icon: '🗺️', hint: 'Tap it on the city map', fact: 'A Gothic Revival castle finished in 1914. Its towers show above the trees from the streets below.' },
    { key: 'm:Pearson Airport', name: 'Pearson Airport', icon: '✈️', hint: 'Tap it on the city map', fact: 'Canada\'s busiest airport. The planes come in low over the 401.' },
    { key: 'm:Distillery District', name: 'Distillery District', icon: '🥃', hint: 'Tap it on the city map', fact: 'One of the largest collections of Victorian industrial buildings in North America, now full of cafés and galleries.' },
    { key: 'm:Port Lands', name: 'Port Lands', icon: '🚢', hint: 'Tap it on the city map', fact: 'Toronto\'s old industrial port: silos, ship channels and a few lake freighters still tied up.' },
    { key: 'm:Pickering Village', name: 'Pickering Village', icon: '🧱', hint: 'Tap it on the city map', fact: 'A heritage village main street at the east end of the map, on the old road to Kingston.' },
    { key: 'm:Guild Park', name: 'Guild Park', icon: '🎨', hint: 'Tap it on the city map', fact: 'A sculpture garden built from pieces of lost Toronto buildings, on top of the Scarborough cliffs.' },
    { key: 'm:Unionville Main St', name: 'Unionville Main St', icon: '🍦', hint: 'Tap it on the city map', fact: 'A village main street from the 1800s; now a weekend outing for families.' },
    { key: 'm:Chinatown', name: 'Chinatown', icon: '🪧', hint: 'Tap it on the city map', fact: 'Around Spadina and Dundas: fruit stands on the sidewalk, roast duck in the windows, the 510 streetcar down the middle.' },
  ] },
];
export const STAMPS: Record<string, Stamp> = Object.fromEntries(ALBUM.flatMap((s) => s.stamps.map((x) => [x.key, x])));
export const STAMP_TOTAL = Object.keys(STAMPS).length;
/** 每盖一个章的奖励；全部集齐的大奖 */
export const STAMP_REWARD = 20, ALBUM_REWARD = 2000;

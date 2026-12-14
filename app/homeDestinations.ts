export const groups = ['All places', 'City stops', 'Sports', 'Outdoors'] as const;
export type Group = (typeof groups)[number];
export interface Stop {
  id: string;
  place: string;
  area: string;
  group: Exclude<Group, 'All places'>;
  image: string;
  alt: string;
  story: string;
}
export const stops: Stop[] = [
  {
    id: 'zhongying',
    place: 'Chinatown',
    area: 'Spadina Avenue',
    group: 'City stops',
    image: 'chinatown',
    alt: 'Colourful storefronts beside the streetcar tracks on Spadina Avenue',
    story: 'Meet a friend on Spadina, fold dumplings and wander the block.',
  },
  {
    id: 'niagara',
    place: 'Niagara Falls',
    area: 'Niagara Region',
    group: 'Outdoors',
    image: 'falls',
    alt: 'Water curving over Horseshoe Falls, with visitors on the stone lookout',
    story: 'Find a spot at the railing and frame the tour boat through the mist.',
  },
  {
    id: 'raptors',
    place: 'Scotiabank Arena',
    area: 'Downtown Toronto',
    group: 'Sports',
    image: 'raptors',
    alt: 'Red seating tiers surrounding the Raptors’ hardwood and centre scoreboard',
    story: 'Step onto the Raptors’ court for five shots from the baseline.',
  },
  {
    id: 'shekou',
    place: 'Port Credit',
    area: 'Mississauga',
    group: 'Outdoors',
    image: 'marina',
    alt: 'A red and white lighthouse overlooking sailboats in the marina',
    story: 'Meet at the lighthouse and follow the docks along the waterfront.',
  },
  {
    id: 'chunjian',
    place: 'Rogers Centre',
    area: 'Downtown Toronto',
    group: 'Sports',
    image: 'ballpark',
    alt: 'The Blue Jays’ diamond and an open stadium roof with the CN Tower beyond the outfield',
    story: 'Take batting practice under the open roof, with the CN Tower in view.',
  },
  {
    id: 'cedarfarm',
    place: 'Cedar Lane Farm',
    area: 'North of the city',
    group: 'Outdoors',
    image: 'farm',
    alt: 'A red barn, horses and spotted cows beside rows of barley',
    story: 'Walk the barley rows, meet the horses and bring in the harvest.',
  },
  {
    id: 'velodrome',
    place: 'Mattamy National Cycling Centre',
    area: 'Milton',
    group: 'Sports',
    image: 'velodrome',
    alt: 'A banked oval cycling track viewed from inside the Milton velodrome',
    story: 'Ride the banked track and give a friend a lap time to beat.',
  },
  {
    id: 'meisha',
    place: 'Woodbine Beach',
    area: 'The Beaches',
    group: 'Outdoors',
    image: 'beach',
    alt: 'Players beside a beach volleyball net and striped umbrellas on Lake Ontario',
    story: 'Bring a friend to the sand and serve a ball over the beach net.',
  },
  {
    id: 'guanlan',
    place: 'McMichael Gallery',
    area: 'Kleinburg',
    group: 'City stops',
    image: 'gallery',
    alt: 'Framed landscapes lining the wall at the McMichael Gallery',
    story: 'Choose a favourite landscape, then try hanging the collection.',
  },
  {
    id: 'motormuseum',
    place: 'Canadian Automotive Museum',
    area: 'Oshawa',
    group: 'City stops',
    image: 'motormuseum',
    alt: 'Vintage cars displayed on the wooden gallery floor at the automotive museum',
    story: 'Look under the hood of a different decade in the vintage car collection.',
  },
  {
    id: 'pinelake',
    place: 'Pine Ridge Lake',
    area: 'Northern trails',
    group: 'Outdoors',
    image: 'lake',
    alt: 'Pines and boulders along the blue lake, with fishing rods on the near shore',
    story: 'Settle into a quiet spot on the rocky shore and see what bites.',
  },
  {
    id: 'baoan',
    place: 'Celebration Square',
    area: 'Mississauga',
    group: 'City stops',
    image: 'celebration',
    alt: 'Twin screens and a stage looking out over the lawn at Celebration Square',
    story: 'Meet by the fountains and play back the order of the jets.',
  },
  {
    id: 'airport',
    place: 'Pearson Airport',
    area: 'Mississauga',
    group: 'City stops',
    image: 'pearson',
    alt: 'A player beside parked passenger jets at Pearson Airport',
    story: 'Explore Terminal 1 and try matching the bags to their destinations.',
  },
];
export const featuredStops = ['chunjian', 'niagara', 'raptors'].map((id) =>
  stops.find((stop) => stop.id === id)!
);
export function sceneImage(image: string) {
  return '/promo/visit-' + image + '.webp';
}
export function featureImage(stop: Stop) {
  return '/promo/toronto-days/feature-' + stop.image + '.webp';
}

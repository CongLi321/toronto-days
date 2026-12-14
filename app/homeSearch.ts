import { sceneImage, stops } from './homeDestinations';
import { logoPath, profiles } from './siteBrand';

const home = 'https://torontodays.com/';
export const cover = '/promo/hello-toronto.webp';
export const title = 'Toronto Days | Toronto Life Simulator & Multiplayer Browser Game';
export const description = 'Explore Toronto in a multiplayer browser game. Meet friends in Chinatown, hit the field at Rogers Centre and visit Niagara Falls. Start your own life in Toronto Days.';
export const preview = {
  url: home + 'promo/toronto-days/home-preview.jpg', width: 1200, height: 630,
  alt: 'Toronto Days game view of Rogers Centre with the stadium roof open and the CN Tower in the distance',
};

export const questions = [
  { id: 'devices', question: 'Can I play Toronto Days on my phone?',
    answer: 'Yes. Open Toronto Days in a phone or desktop browser that supports WebGL 2. Choose Start playing and sign in to create your character. The game runs in the browser without an app download.',
    href: '/guide#first-day', link: 'Your first day in Toronto' },
  { id: 'setting', question: 'Which parts of Toronto can I visit in Toronto Days?',
    answer: 'In downtown Toronto, you can visit Chinatown, the Raptors’ court at Scotiabank Arena and the Blue Jays’ diamond at Rogers Centre. The map also reaches Woodbine Beach on Lake Ontario, Port Credit in Mississauga and the McMichael Gallery in Kleinburg. For a day trip, head to the lookout at Niagara Falls.',
    href: '#city-life', link: 'Explore the game map in pictures' },
  { id: 'friends', question: 'How do I play with a friend?',
    answer: 'Send your friend a destination link from this page and meet in the same scene. Tap their character to chat. For a two-player board game, open Games on your in-game phone, start a room and send them the room link.',
    href: '/guide#games', link: 'Invite someone to a game' },
  { id: 'neighbours', question: 'Who can I talk to in the city?',
    answer: 'You can chat with other players and with AI-controlled game residents. Tap someone in a scene to start a conversation. Open Messages on your in-game phone to find it again.',
    href: '/guide#messages', link: 'Find a conversation' },
  { id: 'pay', question: 'How do I earn my first paycheque?',
    answer: 'Open Jobs on your in-game phone, apply for a job and travel to the workplace. Work is optional. Finish a 20-minute shift to collect eight game hours of pay. You can pause and resume the same job before midnight in Toronto. Starting wages are at least CA$25 per game hour, paid in game money.',
    href: '/guide#work', link: 'Work and payday' },
  { id: 'homes', question: 'How do I find a home in Toronto?',
    answer: 'Tap a house on the city map. An available home shows its asking price, which varies by neighbourhood. To visit another player, open More, choose Neighbours and look under Open homes.',
    href: '/guide#homes', link: 'Homes and visits' },
];

const entity = (id: string) => ({ '@id': home + '#' + id });
export const schema = {
  '@context': 'https://schema.org',
  '@graph': [
    { ...entity('publisher'), '@type': 'Organization', name: 'Toronto Days', url: home,
      logo: new URL(logoPath, home).href, sameAs: profiles.map(profile => profile.url) },
    { ...entity('website'), '@type': 'WebSite', name: 'Toronto Days', url: home, inLanguage: 'en-CA', publisher: entity('publisher') },
    { ...entity('webpage'), '@type': 'WebPage', url: home, name: title, description, inLanguage: 'en-CA',
      isPartOf: entity('website'), mainEntity: entity('game'), hasPart: questions.map(q => entity(q.id)) },
    { ...entity('game'), '@type': 'VideoGame', name: 'Toronto Days', url: home, mainEntityOfPage: entity('webpage'),
      description, inLanguage: 'en-CA', image: preview.url, publisher: entity('publisher'),
      gamePlatform: 'Web browser', applicationCategory: 'Game', genre: ['Life simulation', 'Social simulation'],
      playMode: ['https://schema.org/SinglePlayer', 'https://schema.org/MultiPlayer'],
      contentLocation: { '@type': 'City', name: 'Toronto',
        address: { '@type': 'PostalAddress', addressLocality: 'Toronto', addressRegion: 'Ontario', addressCountry: 'CA' } },
      screenshot: stops.map(stop => new URL(sceneImage(stop.image), home).href),
      potentialAction: { '@type': 'PlayAction', target: 'https://app.torontodays.com/' } },
    ...questions.map(q => ({ ...entity(q.id), '@type': 'Question', url: home + '#' + q.id,
      name: q.question, acceptedAnswer: { '@type': 'Answer', text: q.answer } })),
  ],
};

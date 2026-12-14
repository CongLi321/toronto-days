import type { Metadata, Viewport } from 'next';
import '../privacy/privacy.css';

export const metadata: Metadata = {
  title: 'Toronto player playbook & support · Toronto Days',
  description: 'How to get to work, meet neighbours, visit homes, shop for a used vehicle and play with friends in Toronto Days Toronto.',
  alternates: { canonical: 'https://torontodays.com/guide' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, userScalable: true };

const chapters = [
  ['first-day', 'Your first day'], ['work', 'Work and payday'], ['homes', 'Homes and visits'],
  ['vehicles', 'Cars and motorcycles'], ['messages', 'Chat and Messages'], ['games', 'Games and photos'],
  ['city-hall', 'City Hall elections'], ['live', 'Treasure and parties'], ['community', 'Block or report'], ['contact', 'Player support'],
];

export default function Guide() {
  return <main className="hh-privacy hh-guide" lang="en"><article>
    <a href="/">← Toronto Days home</a>
    <h1>Toronto player playbook</h1>
    <p>Just arrived? Pick a place you’d like to see and someone to say hello to. Come back here when you’re ready for your first shift, a new ride or a place of your own.</p>
    <nav aria-label="Playbook chapters">{chapters.map(([id, title]) => <a key={id} href={'#' + id}>{title}</a>)}</nav>
    <h2 id="first-day">Your first day in Toronto</h2>
    <p>Choose a destination on the map and select <strong>Walk</strong>. Your character makes the trip automatically. At the destination, open the venue and tap a person or an object to see what you can do there.</p>
    <p>For a first outing, try Port Credit to see the boats or the McMichael gallery to see the art. When you return to Toronto Days, choose <strong>Continue</strong> on your character card to pick up where you left off.</p>
    <h2 id="work">Get to work and earn your first pay</h2>
    <ol><li>Open the jobs app on your phone. Base pay starts at $25 per game hour. Check the workplace and requirements before applying. Some jobs ask for a vehicle or a qualification.</li><li>Once hired, choose <strong>Walk to work</strong> on your current job. Your character heads to the workplace. A shift takes 20 minutes with the game visible and pays for eight game hours. Finish to collect your pay, then reopen Jobs to see your paycheque.</li><li>Want to meet friends instead? Explore from day one without an attendance penalty. If you’re already working, finish your first task and tap <strong>Pause shift</strong>. Choose <strong>Resume shift</strong> in Jobs before midnight in Toronto. Changing jobs clears unfinished time.</li><li>If your shift says <strong>Completed</strong>, you’re done for today. Your next regular shift opens on the next calendar day in Toronto.</li></ol>
    <h2 id="homes">Buy a home or visit a neighbour</h2>
    <p>Tap a house on the map to see who lives there. An available home has a listing with its price. Compare houses in different neighbourhoods before you commit. An occupied home lets you meet the owner.</p>
    <p>To visit, open <strong>More → Neighbours</strong> and search for a player. Switch to <strong>Open homes</strong> to browse homes accepting visitors. Under <strong>My home</strong>, you can change whether yours is open for visits.</p>
    <h2 id="vehicles">Shop for a car or motorcycle</h2>
    <p>Visit <strong>Used Car Sales</strong> in the Financial District. Open the used inventory and compare body style, model year, mileage and asking price. For a car, review <strong>Total today</strong> before paying. It includes the trade-in credit, tax, registration and first week of insurance.</p>
    <p>For two wheels, choose <strong>Motorcycles</strong> and inspect a bike. The purchase screen shows the price and any credit for your current motorcycle. Pick up your M2 licence and plate at the dealer, then choose <strong>Motorcycle</strong> for your next map trip. You can keep a car and a motorcycle at the same time.</p>
    <h2 id="messages">Start a chat and find it later</h2>
    <p>Tap someone in the city, open their profile and choose <strong>Chat</strong>. Type your own opening line. To follow up after you’ve left the scene, open <strong>Messages</strong> on your phone and select the same conversation. Look for their name in the inbox if you’ve met several people.</p>
    <h2 id="games">Play with a friend or share a photo</h2>
    <p>Open <strong>Games</strong> on your phone. Start a solo round, or open a two-player room and send its invite link to a friend. For a rematch after a room closes, create a new room and send the new link.</p>
    <p>For a city photo, use the camera on the main game screen. Frame your shot, capture it and open the sharing options. If you want to choose the audience yourself, save the image and post it from your social app.</p>
    <h2 id="city-hall">Vote or run for mayor</h2>
    <p>Open <strong>More → Government</strong> while connected. Select a seat to read the candidates’ pitches and choose <strong>Vote</strong>. To stand for mayor, open the mayor’s seat, write a short campaign line if you like, and choose <strong>Run for mayor</strong>. You can stand for one seat at a time. The weekly ballot closes at midnight as Sunday turns to Monday in Toronto.</p>
    <h2 id="live">Follow a clue or join a party</h2>
    <p>Open <strong>More → Live</strong> for the daily treasure clue. Work out which place it describes and go inside to collect the gem. On the same screen, look under <strong>House parties</strong> for friends who are hosting and choose <strong>Join</strong> while the party is open.</p>
    <h2 id="community">Report or block a player</h2>
    <p>In Messages, open the conversation and choose <strong>More (⋯)</strong>. Choose <strong>Block</strong> to stop contact or <strong>Report and block</strong> to flag harassment. You can also report someone from their profile. For a public post, use Report on the post itself.</p>
    <h2 id="contact">Contact player support</h2>
    <p>Email <a href="mailto:support@torontodays.com?subject=Toronto%20Days%20player%20support">support@torontodays.com</a> with your character name, browser and what happened. If a purchase or shift went wrong, include where you were and the approximate Toronto time. Keep passwords and sign-in codes private.</p>
    <p>For an account deletion or a question about your data, see the <a href="/privacy#contact">privacy notice</a>.</p>
    <h2 id="credits">Game credits</h2>
    <p>Quaternius created the character, tree, street prop and furniture models. The in-game television model is by Kenney. These models are available under CC0.</p>
  </article></main>;
}

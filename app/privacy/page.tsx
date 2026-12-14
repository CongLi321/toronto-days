import type { Metadata } from 'next';
import './privacy.css';

export const metadata: Metadata = { title: 'Privacy notice · Toronto Days', alternates: {canonical: 'https://torontodays.com/privacy'} };

export default function Privacy() {
  return <main className="hh-privacy" lang="en"><article>
    <a href="/">Back to Toronto Days</a>
    <h1>Privacy notice</h1>
    <p>Toronto Days is a social game set in Toronto. You can create a guest character or link an account to return to your character on another device.</p>
    <h2>Your account</h2>
    <p>Clerk handles registration and sign-in. If you choose Google, Google shares your account identifier, basic profile and email address with Clerk so it can identify you and manage your session. Toronto Days uses Convex to match your Clerk account ID to your game character ID. Toronto Days stores your verified account email privately so the site owner can identify your account when providing support. Other players see your character name.</p>
    <h2>Your game and social activity</h2>
    <p>To improve the game and investigate player issues, the site owner can review activity linked to your player ID. This includes game rooms, how you entered, visit times, assigned tasks, choices, progress, rewards claimed, and the sports and games you select or play. Records can include game and match IDs, rounds and scores. Visit times include time spent idle. This history contains no chat text or real-world location.</p>
    <p>We keep up to 300 visits and 300 activity records per player for up to 30 days in the live database. Your cloud save separately keeps game progress, current goals and cumulative counts. Older records may remain in rotating backups until those backups expire.</p>
    <p>Toronto Roommates remembers your seat with a first-party cookie. Anyone with your invitation link can see the apartment, habits and furniture choices on your card. Saving it to your album connects the seat to your signed-in account. We count browser visits, invitation opens and completed pairs to understand how people play.</p>
    <p>Your browser stores a device key and local progress. Our game server on GoDaddy stores character records, cloud saves and social activity, including friends, posts and messages. Other players can see the profile, location in the game and content you share with them. Chat text can be sent to Anthropic for automated safety review before delivery. Private messages are delivered to their recipients.</p>
    <p>Sharing a card or photo to X, Facebook or LinkedIn creates a public preview of that image and caption. Anyone with its link can view it. Toronto Days keeps the 48 most recent previews per player and removes them when the account is deleted.</p>
    <p>Personal game links include a referral code. Toronto Days uses this code to credit the player who shared the link when another player opens the game. The game server also counts game openings and records sharing bonuses.</p>
    <h2>Chats with game residents</h2>
    <p>When you message a game resident, Toronto Days sends recent messages from that conversation, your character’s in-game name and location, and the resident’s profile to the configured model provider to generate a reply. On the live site this feature uses Anthropic’s Claude when connected. Your resident chat history is stored on your device.</p>
    <h2 id="contact">Contact</h2>
    <p>For questions about your information, or to request deletion of your account and associated character, email <a href="mailto:support@torontodays.com">support@torontodays.com</a>. Include your character name. We may need to verify ownership before acting on an account request.</p>
  </article></main>;
}

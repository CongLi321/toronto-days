import type { Metadata, Viewport } from 'next';
import { ORIGINS, originOdds } from './origins';
import { startingFundsLabel } from './originCard';
import { composerUrl } from './socialLinks';
import { community, logoPath, profiles } from './siteBrand';
import { ENTER_TOTAL } from './budget';
import styles from './welcome.module.css';
import { PartyLink } from './party/PartyInvite';
import SceneGallery from './SceneGallery';
import FeaturedScene from './FeaturedScene';
import HomeTrailer from './HomeTrailer';
import { cover, description, preview, questions, schema, title } from './homeSearch';

const origin = 'https://torontodays.com';
const playUrl = process.env.NODE_ENV === 'development' ? '/play' : 'https://app.torontodays.com/';
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: origin + '/' },
  robots: { index: true, follow: true, 'max-image-preview': 'large' },
  openGraph: {
    type: 'website',
    siteName: 'Toronto Days',
    title,
    description,
    url: origin + '/',
    locale: 'en_CA',
    images: [preview],
  },
  twitter: { card: 'summary_large_image', title, description, images: [preview] },
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  userScalable: true,
  maximumScale: 5,
  themeColor: '#122f2b',
};

function Brand() {
  return (
    <a className={styles.brand} href="/" aria-label="Toronto Days home">
      <img src={logoPath} alt="" width="40" height="40" />
      Toronto Days
    </a>
  );
}
function Play({ compact = false }: { compact?: boolean }) {
  return (
    <a className={compact ? styles.navPlay : styles.play} href={playUrl}>
      {' '}
      {compact ? 'Play now' : 'Start playing'} <span aria-hidden="true">↗</span>
    </a>
  );
}

export default function Home() {
  return (
    <div className={styles.page}>
      <link
        rel="preload"
        href="/promo/toronto-days/type/instrument-serif-italic.ttf"
        as="font"
        type="font/ttf"
        crossOrigin="anonymous"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <a href="#city-life" className={styles.skip}>
        Skip to destinations
      </a>
      <header className={styles.header}>
        <div className={styles.navInner}>
          <Brand />
          <nav aria-label="Main navigation">
            <a href="#city-life">Explore the city</a>
            <a href="#backstories">Backstories</a>
            <a href="/guide">Playbook</a>
          </nav>
          <Play compact />
        </div>
      </header>
      <main className={styles.siteMain}>
        <section className={styles.hero} aria-labelledby="home-title">
          <div className={styles.heroGrid}>
            <div className={styles.intro}>
              <p className={styles.kicker}>Multiplayer life simulator</p>
              <h1 id="home-title">
                Your life in <br />
                <em>Toronto.</em>
              </h1>
              <p className={styles.lede}>
                Meet a friend on Spadina, shoot hoops on the Raptors’ court, then head home to a place
                you can make your own.
              </p>
              <div className={styles.heroActions}>
                <Play />
                <HomeTrailer playUrl={playUrl} />
              </div>
              <PartyLink />
              <p className={styles.devices}>Play in your browser on mobile or desktop.</p>
            </div>
            <FeaturedScene playUrl={playUrl} />
          </div>
        </section>

        <section id="city-life" className={styles.city} aria-labelledby="city-title">
          <div className={styles.wrap}>
            <div className={styles.sectionTop}>
              <div>
                <p className={styles.kicker}>Explore the game map</p>
                <h2 id="city-title">Where to first?</h2>
              </div>
              <p>
                There are {ENTER_TOTAL} places to play across the map. Pick a scene below to start there.
              </p>
            </div>
            <SceneGallery playUrl={playUrl} />
          </div>
        </section>

        <section id="meetup" className={styles.life} aria-labelledby="life-title">
          <div className={styles.lifeInner}>
            <div className={styles.lifeArt}>
              <picture>
                <source media="(max-width: 650px)" srcSet="/promo/hello-toronto-small.webp" />
                <img
                  src={cover}
                  alt="Toronto Days artwork showing three neighbours meeting beside a red streetcar"
                  width="1536"
                  height="1024"
                  loading="lazy"
                  decoding="async"
                />
              </picture>
            </div>
            <div className={styles.lifeCopy}>
              <p className={styles.kicker}>Life between stops</p>
              <h2 id="life-title">
                Save a seat <br />
                for a friend.
              </h2>
              <p>
                Send someone a destination link and meet in the same scene. Tap their character to say
                hello, then pick up the conversation later in Messages.
              </p>
              <div className={styles.routes}>
                <a href={playUrl + '?visit=zhongying'}>
                  Meet in Chinatown <span aria-hidden="true">↗</span>
                </a>
                <a
                  href={
                    process.env.NODE_ENV === 'development'
                      ? '/roommates'
                      : 'https://app.torontodays.com/roommates'
                  }
                >
                  Invite a friend to be roommates <span aria-hidden="true">→</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        <section id="backstories" className={styles.origins} aria-labelledby="origins-title">
          <div className={styles.originInner}>
            <div className={styles.originIntro}>
              <p className={styles.kicker}>Character backstories</p>
              <h2 id="origins-title">
                What brings you <br />
                to Toronto?
              </h2>
              <p>
                Your free backstory draw sets your starting cash, housing options and the first message
                on your phone. Amounts are in game CAD. Open a story to see who’s waiting for you.
              </p>
              <a className={styles.textLink} href="/guide#work">
                How your first paycheque works <span aria-hidden="true">→</span>
              </a>
            </div>
            <div className={styles.stories}>
              {originOdds().map(({ id, name, icon, pct }, i) => {
                const story = ORIGINS[id];
                return (
                  <details key={id} name="backstory-preview" open={i === 0}>
                    <summary>
                      <span className={styles.storyIcon} aria-hidden="true">
                        {icon}
                      </span>
                      <span>
                        <strong>{name}</strong>
                        <span className={styles.storyCash}>{startingFundsLabel(story)}</span>
                      </span>
                      <small>{pct}% chance</small>
                      <i aria-hidden="true" />
                    </summary>
                    <div className={styles.storyBody}>
                      <p>{story.preview}</p>
                      <blockquote>
                        <cite>{story.sms[0]}</cite>
                        {story.sms[1]}
                      </blockquote>
                    </div>
                  </details>
                );
              })}
            </div>
          </div>
        </section>

        <section id="questions" className={styles.questions} aria-labelledby="questions-title">
          <div className={styles.questionInner}>
            <div>
              <p className={styles.kicker}>Player playbook</p>
              <h2 id="questions-title">
                Before you <br />
                move in.
              </h2>
              <a className={styles.textLink} href="/guide">
                Read the playbook <span aria-hidden="true">→</span>
              </a>
            </div>
            <div className={styles.answers}>
              {questions.map((q) => (
                <details id={q.id} key={q.id}>
                  <summary>
                    {q.question}
                    <i aria-hidden="true" />
                  </summary>
                  <p>
                    {q.answer} <a href={q.href}>{q.link}</a>
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <div className={styles.footerLead}>
            <h2>
              See you in <em>Toronto.</em>
            </h2>
            <Play />
          </div>
          <div className={styles.directory}>
            <div>
              <Brand />
              <p>A social life game set in Toronto, Canada.</p>
              <nav aria-label="Official profiles" className={styles.profiles}>
                {profiles.map(profile => <a key={profile.url} href={profile.url} rel="me">{profile.label} ↗</a>)}
              </nav>
            </div>
            <nav aria-label="Player resources">
              <h3>Player resources</h3>
              <a href="/guide">Player playbook</a>
              <a href="/guide#community">Community &amp; reporting</a>
              <a href={community}>Join r/TorontoDays ↗</a>
              <a href="/guide#credits">Game credits</a>
              <a
                href={composerUrl('linkedin', '', origin + '/')}
                target="_blank"
                rel="noopener noreferrer"
              >
                Share on LinkedIn ↗
              </a>
            </nav>
            <nav aria-label="Game posters">
              <h3>Game posters</h3>
              <a href="/promo/toronto-days/arrival.webp">Moving day</a>
              <a href="/promo/toronto-days/chinatown.webp">Chinatown</a>
              <a href="/promo/toronto-days/courtside.webp">Courtside</a>
            </nav>
            <nav aria-label="Support and privacy">
              <h3>Support &amp; privacy</h3>
              <a href="/guide#contact">Contact player support</a>
              <a href="/privacy">Privacy notice</a>
              <a href="/privacy#contact">Account &amp; data requests</a>
            </nav>
          </div>
          <p className={styles.copyright}>© 2026 Toronto Days</p>
        </div>
      </footer>
    </div>
  );
}

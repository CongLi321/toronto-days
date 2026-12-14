# Toronto Days

[Play in your browser](https://app.torontodays.com/) · [Player guide](https://torontodays.com/guide) · [Project website](https://torontodays.com/)

![Toronto Days gameplay at Rogers Centre with the roof open and the CN Tower in view](public/promo/toronto-days/home-preview.jpg)

Toronto Days is a multiplayer 3D life simulator set in Toronto. Start with a character and a place to live, find work, furnish your home and explore the city with friends. Meet at the TORONTO sign, head to Chinatown or take a trip to Niagara Falls.

The game runs in the browser with React, Next.js and Three.js. A Node.js server handles real-time movement, chat and multiplayer games over WebSockets.

## Run locally

Use Node.js 24, npm and a WebGL 2 browser. Local preview works without external accounts or API keys.

```sh
git clone https://github.com/CongLi321/toronto-days.git
cd toronto-days
npm ci
npm run server
```

In a second terminal, from the same folder, run `npm run dev`. Open [the game](http://localhost:3000/play) and choose **Local preview**. The [landing page](http://localhost:3000/) runs on the same port.

To try multiplayer, open the local game in two separate browser profiles. Create a character in each, then use **Square** to meet at the TORONTO sign. A green dot marks another player. Purple diamonds mark computer-controlled neighbours.

The browser keeps local progress. The real-time server listens on port 3001 and writes its own state to `server/data/`. The repository includes the game definitions and an empty starting environment. Each installation creates its own player accounts and messages.

## Where to start

| Area | Source |
| --- | --- |
| City and street layout | [CityMap](app/CityMap.tsx), [geography](app/geo.ts), [streets](app/streets/) |
| Interiors and activities | [rooms](app/rooms/), [venue layouts](app/venueRooms.ts) |
| Player experience | [game entry](app/GameEntry.tsx), [phone](app/phone/), [game state](app/store.ts) |
| Multiplayer | [browser client](app/net.ts), [server](server/index.mjs) |
| Accounts and administration | [Convex](convex/), [admin interface](app/admin/) |

After moving map destinations, run `node tools/gen-place-xz.mjs` to refresh the travel coordinates. The game interface is in English. Some source comments and test descriptions are in Chinese.

## Checks

```sh
npm test
node --test server/*.test.mjs
npm run server:test
npm run build
```

The integration suite starts its own real-time server on port 3111 with a temporary database. Use `TEST_PORT` to select another port.

## Optional services

- Set `NEXT_PUBLIC_WS_URL` in `.env.local` if the real-time server uses a different address. For local development the default follows the browser hostname on port 3001.
- For a local admin login, run `npm run admin:token` and use `npm run server:admin` in place of `npm run server`. Open [the admin page](http://localhost:3000/admin). The generated password stays in `server/admin.dev.env`.
- For Google sign-in, configure your own Clerk application and Convex deployment. Next.js uses `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`. The real-time server uses `CLERK_ISSUER`, `ALLOWED_ORIGINS`, `HOODHI_CONVEX_SITE` and a private `HOODHI_GAME_KEY` shared with Convex.
- For model-backed resident conversations, configure `RESIDENT_ANTHROPIC_API_KEY` and `RESIDENT_MODEL` on the Next.js server. Chat review uses `CHAT_REVIEW_KEY` and `CHAT_REVIEW_MODEL`. In production, messages requiring review are held back if the reviewer is unavailable. Configure review on both server processes.

Local preview runs in development mode. The production build expects sign-in, a reverse proxy for `/ws` and public game URLs. For an independent deployment, configure those services and review the Toronto Days domains in [Next.js configuration](next.config.ts), invitation links, social cards and site metadata. Supply the real-time server's environment separately from Next.js.

## License

The original source code is available under the [MIT License](LICENSE). See [asset credits and licensing](CREDITS.md) for the models, icons, typeface, branding and promotional media.

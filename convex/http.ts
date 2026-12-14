import { httpRouter } from 'convex/server';
import { internal } from './_generated/api';
import { httpAction } from './_generated/server';

const http = httpRouter();
http.route({
  path: '/player-account',
  method: 'POST',
  handler: httpAction(async (ctx, req) => {
    const key = process.env.HOODHI_GAME_KEY;
    if (!key || req.headers.get('authorization') !== 'Bearer ' + key) {
      return new Response(null, { status: 401 });
    }
    let body;
    try { body = await req.json(); } catch { return new Response(null, { status: 400 }); }
    if (typeof body?.clerkSubject !== 'string' || !/^user_[A-Za-z0-9]{1,100}$/.test(body.clerkSubject) ||
        typeof body.playerId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(body.playerId)) {
      return new Response(null, { status: 400 });
    }
    const result = await ctx.runMutation(internal.playerAccounts.linkOrFind, { clerkSubject: body.clerkSubject, playerId: body.playerId });
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  }),
});
export default http;

import { internalMutation } from './_generated/server';
import { v } from 'convex/values';

export const linkOrFind = internalMutation({
  args: { clerkSubject: v.string(), playerId: v.string() },
  handler: async (ctx, { clerkSubject, playerId }) => {
    const existing = await ctx.db.query('playerAccounts').withIndex('by_subject', q => q.eq('clerkSubject', clerkSubject)).unique();
    if (existing) return { status: 'linked', playerId: existing.playerId } as const;
    const current = await ctx.db.query('playerAccounts').withIndex('by_player', q => q.eq('playerId', playerId)).unique();
    if (current) return { status: 'conflict' } as const;
    await ctx.db.insert('playerAccounts', { clerkSubject, playerId });
    return { status: 'linked', playerId } as const;
  },
});

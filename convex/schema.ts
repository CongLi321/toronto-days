import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  playerAccounts: defineTable({
    clerkSubject: v.string(),
    playerId: v.string(),
  }).index('by_subject', ['clerkSubject']).index('by_player', ['playerId']),
});

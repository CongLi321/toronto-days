export async function residentClaudeKey() {
  return process.env.RESIDENT_ANTHROPIC_API_KEY?.trim() || '';
}

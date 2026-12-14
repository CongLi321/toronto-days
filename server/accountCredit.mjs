// The operator supplies cumulative test funds per player in the private data directory.
export function creditPatch(state, total) {
  if (!Number.isSafeInteger(total) || total <= 0 || !state?.created ||
      !Number.isFinite(state.money) || !Array.isArray(state.ledger)) return null;
  // Older clients preserve ledger entries even when they drop newer save fields.
  const receipt = state.ledger.reduce((n, item) => Number.isSafeInteger(item?.testFundsTotal) ? Math.max(n, item.testFundsTotal) : n, 0);
  const paid = Math.max(Number.isSafeInteger(state.testFundsPaid) ? state.testFundsPaid : 0, receipt);
  if (paid >= total) return null;
  const amt = total - paid;
  const entry = { t: state.mins, amt, note: 'Testing funds', testFundsTotal: total };
  return { testFundsPaid: total, money: state.money + amt, ledger: [entry, ...state.ledger].slice(0, 60) };
}

export function creditedSave(data, total) {
  if (!total) return data;
  let state;
  try { state = JSON.parse(data); } catch { return data; }
  const patch = creditPatch(state, total);
  return patch ? JSON.stringify({ ...state, ...patch }) : data;
}

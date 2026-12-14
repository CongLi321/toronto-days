const KEY = 'hoodhi-message-alerts';
export function alertsAvailable(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext && 'Notification' in window;
}
export function alertsEnabled(): boolean {
  try { return alertsAvailable() && Notification.permission === 'granted' && localStorage.getItem(KEY) === 'on'; }
  catch { return false; }
}
export async function changeAlerts(enable: boolean): Promise<boolean> {
  try {
    if (!enable) { localStorage.removeItem(KEY); return false; }
    if (!alertsAvailable() || await Notification.requestPermission() !== 'granted') return false;
    localStorage.setItem(KEY, 'on'); return true;
  } catch { return false; }
}
/** Browser alerts only while the running game tab is in the background. */
export function alertMessage(from: string, tag: string): void {
  if (!alertsEnabled() || document.visibilityState !== 'hidden') return;
  try {
    const alert = new Notification('Toronto Days · ' + from, { body: 'New message', tag: 'hoodhi-' + tag });
    alert.onclick = () => { window.focus(); alert.close(); };
  } catch { /* Some browsers accept only service-worker notifications. In-game alerts still work. */ }
}

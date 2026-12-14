import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function privateContacts(dir) {
  const file = dir && join(dir, 'clerk-emails.json');
  const entries = new Map(file && existsSync(file) ? Object.entries(JSON.parse(readFileSync(file, 'utf8'))) : []);
  return {
    get(id) { return entries.get(id); },
    set(id, email) {
      if ((entries.get(id) || null) === email) return;
      const next = new Map(entries);
      if (email) next.set(id, email); else next.delete(id);
      if (file) {
        writeFileSync(file + '.tmp', JSON.stringify(Object.fromEntries(next)), { mode: 0o600 });
        renameSync(file + '.tmp', file);
      }
      if (email) entries.set(id, email); else entries.delete(id);
    },
  };
}

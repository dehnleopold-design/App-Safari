// Speicher: in claude.ai (Artefakt) privat im Claude-Konto des Nutzers (db-Capability),
// sonst lokal im Browser (IndexedDB). Gleiche Schnittstelle für beide.
import { db as idb } from './db.js';

const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);

function cloudStore(cdb, uid) {
  const col = () => cdb.collection('data/users/' + uid);
  const doc = (k) => col().doc(k);
  return {
    kind: 'cloud',
    async loadAll() {
      const snap = await col().get();
      const out = { profile: null, about: null, items: [], aiEnabled: true };
      for (const d of snap.docs) {
        const v = d.data();
        if (d.id === 'profile') out.profile = v.profile ?? null;
        else if (d.id === 'settings') out.aiEnabled = v.aiEnabled !== false;
        else if (d.id === 'about') out.about = v.about ?? null;
        else if (d.id.startsWith('item_')) out.items.push({ ...v });
      }
      return out;
    },
    putItem: (item) => doc('item_' + item.id).set(item),
    deleteItem: (id) => doc('item_' + id).delete(),
    putProfile: (profile) => doc('profile').set({ profile }),
    putAbout: (about) => doc('about').set({ about }),
    putSettings: (s) => doc('settings').set(s),
    async clearAll() {
      const snap = await col().get();
      for (const d of snap.docs) await doc(d.id).delete();
    },
  };
}

const localStore = {
  kind: 'local',
  async loadAll() {
    return {
      profile: (await idb.get('kv', 'profile')) || null,
      about: (await idb.get('kv', 'about')) || null,
      items: (await idb.all('items')) || [],
      aiEnabled: (await idb.get('kv', 'aiEnabled')) !== false,
    };
  },
  putItem: (item) => idb.put('items', item),
  deleteItem: (id) => idb.delete('items', id),
  putProfile: (p) => idb.put('kv', p, 'profile'),
  putAbout: (a) => idb.put('kv', a, 'about'),
  putSettings: (s) => idb.put('kv', s.aiEnabled, 'aiEnabled'),
  async clearAll() { await idb.clear('items'); await idb.clear('kv'); },
};

/** Wählt den Speicher: Claude-Konto, wenn die App als Artefakt läuft und angemeldet ist. */
export async function openStore() {
  if (window.claude?.use) {
    try {
      const [cdb, user] = await withTimeout(Promise.all([window.claude.use('db'), window.claude.use('user')]), 12000) || [];
      const uid = cdb && user ? await user.id() : null;
      if (uid) return cloudStore(cdb, uid);
    } catch { /* weiter mit lokalem Speicher */ }
  }
  return localStore;
}

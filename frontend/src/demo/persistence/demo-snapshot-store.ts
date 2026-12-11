import { DEMO_VERSION } from '../contracts';

interface StoredSnapshot {
  v: number;
  shipments: unknown[];
}

export class DemoSnapshotStore {
  constructor(private readonly key: string) {}

  load(): StoredSnapshot | null {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return null;
      const snapshot = JSON.parse(raw);
      if (snapshot?.v !== DEMO_VERSION || !Array.isArray(snapshot.shipments)) return null;
      return snapshot;
    } catch {
      return null;
    }
  }

  save(snapshot: StoredSnapshot): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(snapshot));
    } catch {
      // Private browsing and storage quotas can make the demo memory-only.
    }
  }
}

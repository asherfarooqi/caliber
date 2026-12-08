/** Minimal in-memory window.localStorage/sessionStorage for node-env tests. */
class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
}

export function installStorage(): void {
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  g.window = g.window ?? (globalThis as unknown as Record<string, unknown>);
  g.window.localStorage = new MemStorage();
  g.window.sessionStorage = new MemStorage();
}

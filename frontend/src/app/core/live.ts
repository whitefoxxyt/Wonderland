import { LiveMessage } from './models';

/** WebSocket spectateur avec reconnexion automatique (serveur redémarré, Wi-Fi capricieux…). */
export class LiveSocket {
  private ws?: WebSocket;
  private retry?: ReturnType<typeof setTimeout>;
  private closed = false;

  constructor(
    private readonly path: string,
    private readonly onMessage: (message: LiveMessage) => void,
    private readonly onStatus: (connected: boolean) => void = () => {},
  ) {
    this.connect();
  }

  close(): void {
    this.closed = true;
    clearTimeout(this.retry);
    this.ws?.close();
  }

  private connect(): void {
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${protocol}://${location.host}${this.path}`);
    this.ws = ws;
    ws.onopen = () => this.onStatus(true);
    ws.onmessage = (event) => this.onMessage(JSON.parse(event.data) as LiveMessage);
    ws.onclose = () => {
      this.onStatus(false);
      if (!this.closed) this.retry = setTimeout(() => this.connect(), 2000);
    };
  }
}

/** Petit stockage local tolérant (navigation privée, stockage bloqué…). */
export const storage = {
  get(key: string): string {
    try {
      return localStorage.getItem(key) ?? '';
    } catch {
      return '';
    }
  },
  set(key: string, value: string): void {
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch {
      /* stockage indisponible : on garde la valeur en mémoire seulement */
    }
  },
};

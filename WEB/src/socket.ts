import type { MessageType, WsMessage } from './protocol';
import { WebConstants } from './constants';

export function resolveWsUrl(): string {
  const override = new URLSearchParams(location.search).get(WebConstants.wsUrlQueryParam);
  if (override) return override;
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  return scheme + '://' + location.host + WebConstants.wsPath;
}

export class GameSocket {
  private ws: WebSocket | null = null;
  private readonly handlers = new Map<MessageType, (message: never) => void>();
  onOpen: (() => void) | null = null;
  onClose: (() => void) | null = null;

  connect(): void {
    this.ws = new WebSocket(resolveWsUrl());
    this.ws.onopen = () => this.onOpen?.();
    this.ws.onclose = () => this.onClose?.();
    this.ws.onerror = () => {};
    this.ws.onmessage = (event) => this.route(String(event.data));
  }

  on<T extends WsMessage>(type: T['type'], handler: (message: T) => void): void {
    this.handlers.set(type, handler);
  }

  send<T extends WsMessage>(message: T): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  isOpen(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  private route(raw: string): void {
    let parsed: WsMessage;
    try {
      parsed = JSON.parse(raw) as WsMessage;
    } catch {
      console.error('Unparseable message: ' + raw);
      return;
    }
    const handler = this.handlers.get(parsed.type);
    if (handler) {
      handler(parsed as never);
    } else {
      console.log('Unhandled message type: ' + parsed.type);
    }
  }
}

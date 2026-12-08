import { IncomingMessage } from 'http';
import { Duplex } from 'stream';

/**
 * Safely parses an HTTP Upgrade request URL without throwing uncaught
 * TypeError [ERR_INVALID_URL] on malformed request URLs or Host headers.
 */
export function parseUpgradeUrl(request: IncomingMessage, socket: Duplex): URL | null {
  try {
    const rawHost = String(request.headers.host || 'localhost').split(',')[0].trim() || 'localhost';
    return new URL(request.url || '/', `http://${rawHost}`);
  } catch {
    try {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    } catch {}
    try {
      socket.destroy();
    } catch {}
    return null;
  }
}

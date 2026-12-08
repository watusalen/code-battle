import { createBrainHost } from './brainHost';
import type { HostReply, HostRequest } from './protocol';

/**
 * Entry point of the Web Worker where one robot written in the editor runs.
 * A worker has no access to the page (no DOM, no saved robots, no other robot). Before any student
 * code is loaded, the ways out to the network are removed too. This is best effort: the real
 * guarantee is that only the commands listed in protocol.ts ever reach the game.
 */
const scope = self as unknown as { postMessage(message: HostReply): void; onmessage: ((event: MessageEvent<HostRequest>) => void) | null };

const BLOCKED_GLOBALS = [
  'fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel', 'Worker', 'SharedWorker',
];
for (const name of BLOCKED_GLOBALS) {
  Object.defineProperty(scope, name, { value: undefined, writable: false, configurable: false });
}
// Storage and locks live on `navigator`; hide them too (a failure here just means the browser has no such thing).
for (const name of ['storage', 'locks', 'serviceWorker']) {
  try {
    Object.defineProperty(self.navigator, name, { value: undefined, writable: false, configurable: false });
  } catch {
    /* nothing to hide */
  }
}

const handle = createBrainHost((reply) => scope.postMessage(reply));
scope.onmessage = (event) => handle(event.data);

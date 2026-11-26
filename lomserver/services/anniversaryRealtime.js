import { WebSocketServer, WebSocket } from 'ws';
import { getLeaderboard, onLeaderboardChange } from '../routes/anniversaryRoutes.js';
import logger from '../utils/logger.js';

export function attachAnniversaryRealtime(server) {
  const sockets = new WebSocketServer({ server, path: '/api/anniversary/ws', maxPayload: 1024 });
  let fetching;
  const snapshot = () => {
    fetching ??= getLeaderboard().then(JSON.stringify).finally(() => { fetching = null; });
    return fetching;
  };
  const send = (client, payload) => {
    if (client.readyState === WebSocket.OPEN && client.bufferedAmount < 65536) client.send(payload);
  };
  const report = (error) => logger.warn('周年排行榜读取失败', { message: error.message });
  sockets.on('connection', (socket) => {
    socket.on('error', () => socket.terminate());
    snapshot().then((payload) => send(socket, payload)).catch(report);
  });
  let pending = false;
  const unsubscribe = onLeaderboardChange(async () => {
    if (!sockets.clients.size) return;
    if (pending) return;
    pending = true;
    try {
      // If a read began before the commit, wait for it and start a fresh one.
      if (fetching) await fetching.catch(report);
      pending = false;
      const payload = await snapshot();
      for (const socket of sockets.clients) send(socket, payload);
    } catch (error) {
      report(error);
    }
  });
  let closed = false;
  return () => {
    if (closed) return;
    closed = true;
    unsubscribe();
    for (const socket of sockets.clients) socket.terminate();
    sockets.close();
  };
}

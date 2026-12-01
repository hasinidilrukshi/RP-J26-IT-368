import { Server } from 'socket.io';

let io = null;

/**
 * Socket.IO is used to push live updates to the dashboard AND the Flutter app.
 *
 * Events emitted by the server:
 *   threat:created  -> full threat object
 *   threat:updated  -> full threat object
 *   threat:deleted  -> { _id }
 *   hotel:created   -> full hotel object
 *   hotel:updated   -> full hotel object
 *   hotel:deleted   -> { _id }
 */
export function initRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: true, credentials: true },
  });

  io.on('connection', (socket) => {
    const client = socket.handshake.query?.client || 'unknown';
    console.log(`🔌 Socket connected (${client}) ${socket.id}`);
    io.emit('clients:count', io.engine.clientsCount);

    socket.on('disconnect', () => {
      io.emit('clients:count', io.engine.clientsCount);
    });
  });

  return io;
}

export function emit(event, payload) {
  if (io) io.emit(event, payload);
}

export function connectedClients() {
  return io ? io.engine.clientsCount : 0;
}

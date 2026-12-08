// Minimaler WebSocket-Server (RFC 6455, nur Textframes senden) auf node:http.
// Bewusst ohne Abhängigkeit, damit der Mock-Server ohne npm install läuft.
import http from 'node:http';
import crypto from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME = 1024 * 1024;

function encodeFrame(opcode, payload) {
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

/** Liest einen Frame vom Pufferanfang. Gibt null zurück, wenn er noch unvollständig ist. */
function parseFrame(buf) {
  if (buf.length < 2) return null;
  const opcode = buf[0] & 0x0f;
  const masked = (buf[1] & 0x80) !== 0;
  let len = buf[1] & 0x7f;
  let offset = 2;
  if (len === 126) {
    if (buf.length < 4) return null;
    len = buf.readUInt16BE(2);
    offset = 4;
  } else if (len === 127) {
    if (buf.length < 10) return null;
    len = Number(buf.readBigUInt64BE(2));
    offset = 10;
  }
  if (len > MAX_FRAME) return { opcode: 0x8, payload: Buffer.alloc(0), size: buf.length };
  let mask = null;
  if (masked) {
    if (buf.length < offset + 4) return null;
    mask = buf.subarray(offset, offset + 4);
    offset += 4;
  }
  if (buf.length < offset + len) return null;
  const payload = Buffer.from(buf.subarray(offset, offset + len));
  if (mask) for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i % 4];
  return { opcode, payload, size: offset + len };
}

export function createWsServer({ host = '127.0.0.1', path = '/ws', onConnection, onMessage }) {
  const sockets = new Set();
  const server = http.createServer((_req, res) => {
    res.writeHead(426, { 'Content-Type': 'text/plain' });
    res.end('Nur WebSocket (ws://.../ws).');
  });

  server.on('upgrade', (req, socket) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const key = req.headers['sec-websocket-key'];
    if (url.pathname !== path || typeof key !== 'string') {
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      return;
    }
    const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '',
        '',
      ].join('\r\n'),
    );
    socket.setNoDelay(true);
    sockets.add(socket);

    const client = {
      closed: false,
      send(text) {
        if (client.closed || socket.destroyed) return;
        socket.write(encodeFrame(0x1, Buffer.from(text, 'utf8')));
      },
      close() {
        if (client.closed) return;
        client.closed = true;
        socket.end(encodeFrame(0x8, Buffer.alloc(0)));
      },
    };
    const markClosed = () => {
      client.closed = true;
      sockets.delete(socket);
    };
    socket.on('close', markClosed);
    socket.on('error', markClosed);

    let buf = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      for (;;) {
        const frame = parseFrame(buf);
        if (!frame) break;
        buf = buf.subarray(frame.size);
        if (frame.opcode === 0x8) {
          client.close();
          break;
        }
        if (frame.opcode === 0x1 && onMessage) onMessage(client, frame.payload.toString('utf8'));
        if (frame.opcode === 0x9 && !socket.destroyed) socket.write(encodeFrame(0xa, frame.payload));
      }
    });

    onConnection(client);
  });

  return {
    listen(port) {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          server.off('error', reject);
          resolve(server.address().port);
        });
      });
    },
    close() {
      for (const socket of sockets) socket.destroy();
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
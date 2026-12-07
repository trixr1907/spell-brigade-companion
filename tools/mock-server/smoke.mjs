// Smoke-Test für den Mock-Server (Gate 2).
// Startet den Server auf einem freien Port, verbindet sich als Client, empfängt jedes Szenario
// vollständig und prüft: erste Nachricht ist `hello`, seq lückenlos, jede Nachricht schema-valide,
// Anzahl entspricht dem Szenario. Beendet sich selbst. Aufruf: node tools/mock-server/smoke.mjs
import http from 'node:http';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createValidator } from '../lib/validate.mjs';
import { buildScenario, SCENARIO_NAMES } from './scenarios.mjs';
import { startMockServer } from './server.mjs';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const SPEED = 50;
const SCENARIO_TIMEOUT_MS = 60_000;

const schema = JSON.parse(readFileSync(new URL('../../protocol/schema.json', import.meta.url), 'utf8'));
const validator = createValidator(schema);

/** Verbindet als WebSocket-Client und ruft onText für jeden Textframe auf. */
function connect(port, onText) {
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const req = http.request({
      host: '127.0.0.1',
      port,
      path: '/ws',
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Key': key,
        'Sec-WebSocket-Version': '13',
      },
    });
    req.on('error', reject);
    req.on('response', (res) => reject(new Error(`Kein Upgrade, HTTP ${res.statusCode}`)));
    req.on('upgrade', (res, socket, head) => {
      const expected = crypto.createHash('sha1').update(key + GUID).digest('base64');
      if (res.headers['sec-websocket-accept'] !== expected) {
        socket.destroy();
        reject(new Error('Ungültiger Sec-WebSocket-Accept'));
        return;
      }
      let buf = Buffer.alloc(0);
      const drain = () => {
        for (;;) {
          if (buf.length < 2) return;
          const opcode = buf[0] & 0x0f;
          let len = buf[1] & 0x7f;
          let offset = 2;
          if (len === 126) {
            if (buf.length < 4) return;
            len = buf.readUInt16BE(2);
            offset = 4;
          } else if (len === 127) {
            if (buf.length < 10) return;
            len = Number(buf.readBigUInt64BE(2));
            offset = 10;
          }
          if (buf.length < offset + len) return;
          const payload = buf.subarray(offset, offset + len);
          buf = buf.subarray(offset + len);
          if (opcode === 1) onText(payload.toString('utf8'));
        }
      };
      const feed = (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        drain();
      };
      socket.on('data', feed);
      socket.on('error', () => {});
      if (head.length > 0) feed(head);
      resolve({ close: () => socket.destroy() });
    });
    req.end();
  });
}

async function runScenario(name) {
  const expected = buildScenario(name);
  const server = await startMockServer({ port: 0, names: [name], speed: SPEED });
  const problems = [];
  const received = [];
  const counts = {};

  let finish;
  const done = new Promise((resolve) => {
    finish = resolve;
  });

  const client = await connect(server.port, (text) => {
    let msg;
    try {
      msg = JSON.parse(text);
    } catch (err) {
      problems.push(`#${received.length}: kein gültiges JSON (${err.message})`);
      received.push(null);
      if (received.length >= expected.length) finish();
      return;
    }
    const errs = validator.validateMessage(msg);
    if (errs.length > 0) problems.push(`#${received.length}: ${errs[0]}`);
    if (received.length === 0 && msg.type !== 'hello') problems.push('erste Nachricht ist kein hello');
    const prev = received[received.length - 1];
    if (prev && msg.seq !== prev.seq + 1) problems.push(`#${received.length}: seq-Lücke ${prev.seq} -> ${msg.seq}`);
    counts[msg.type] = (counts[msg.type] ?? 0) + 1;
    received.push(msg);
    if (received.length >= expected.length) finish();
  });

  const timer = setTimeout(() => {
    problems.push(`Timeout: ${received.length} von ${expected.length} Nachrichten nach ${SCENARIO_TIMEOUT_MS} ms`);
    finish();
  }, SCENARIO_TIMEOUT_MS);
  await done;
  clearTimeout(timer);
  client.close();
  await server.close();

  if (received.length !== expected.length) problems.push(`Anzahl ${received.length}, erwartet ${expected.length}`);
  return { name, count: received.length, counts, problems };
}

let failed = false;
for (const name of SCENARIO_NAMES) {
  const r = await runScenario(name);
  const summary = Object.entries(r.counts)
    .map(([type, n]) => `${type}=${n}`)
    .join(' ');
  if (r.problems.length === 0) {
    console.log(`OK    ${r.name}: ${r.count} Nachrichten (${summary})`);
  } else {
    failed = true;
    console.log(`FEHLER ${r.name}: ${r.count} Nachrichten`);
    for (const p of r.problems.slice(0, 10)) console.log(`      ${p}`);
  }
}
console.log(failed ? 'Smoke-Test FEHLGESCHLAGEN' : 'Smoke-Test bestanden');
process.exit(failed ? 1 : 0);
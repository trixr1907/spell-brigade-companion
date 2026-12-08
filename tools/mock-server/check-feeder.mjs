// Prüft den Option-B-Pfad: Der Feeder verbindet sich als Client mit einem echten
// WebSocket-Server auf ws://127.0.0.1:19420/ws. Jede empfangene Nachricht wird gegen
// protocol/schema.json validiert und die Anzahl mit dem Szenario verglichen.
// Aufruf: node tools/mock-server/check-feeder.mjs [--scenario <name>] [--port 19420]
import { readFileSync } from 'node:fs';
import { createWsServer } from './ws-server.mjs';
import { playScenarios } from './feeder.mjs';
import { buildScenario } from './scenarios.mjs';
import { createValidator } from '../lib/validate.mjs';

const schema = JSON.parse(readFileSync(new URL('../../protocol/schema.json', import.meta.url), 'utf8'));
const validator = createValidator(schema);

const args = process.argv.slice(2);
function getArg(name, fallback) {
  const idx = args.indexOf(name);
  if (idx === -1) return fallback;
  const value = args[idx + 1];
  if (value === undefined || value.startsWith('--')) {
    throw new Error(`Wert fehlt für ${name}`);
  }
  return value;
}
const scenario = getArg('--scenario', 'combat');
const port = Number(getArg('--port', '19420'));
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`FEHLER: ungültiger Port: ${port}`);
  process.exit(1);
}

const received = [];
const server = createWsServer({
  host: '127.0.0.1',
  path: '/ws',
  onConnection() {},
  onMessage(_client, text) {
    received.push(text);
  },
});

try {
  await server.listen(port);
  await playScenarios({ url: `ws://127.0.0.1:${port}/ws`, names: [scenario], speed: 50 });
  // Letzte Frames abwarten, bevor der Server geschlossen wird.
  await new Promise((resolve) => setTimeout(resolve, 300));
} finally {
  await server.close();
}

const expected = buildScenario(scenario).length;
const problems = [];
received.forEach((text, i) => {
  let msg;
  try {
    msg = JSON.parse(text);
  } catch (e) {
    problems.push(`#${i}: kein gültiges JSON (${e.message})`);
    return;
  }
  for (const err of validator.validateMessage(msg)) problems.push(`#${i}: ${err}`);
});

if (received.length !== expected) {
  problems.push(`erwartet ${expected} Nachrichten, empfangen ${received.length}`);
}

const types = {};
for (const text of received) {
  try {
    const t = JSON.parse(text).type;
    types[t] = (types[t] ?? 0) + 1;
  } catch {
    // Ungültiges JSON ist oben bereits als Problem erfasst.
  }
}

console.log(`Szenario "${scenario}": ${received.length}/${expected} Nachrichten, Typen: ${JSON.stringify(types)}`);
if (problems.length > 0) {
  console.error(`FEHLER (${problems.length}):\n${problems.slice(0, 10).join('\n')}`);
  process.exit(1);
}
console.log('OK: alle Nachrichten sind schema-valide und vollständig.');
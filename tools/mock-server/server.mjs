// Mock-Stream-Server für das SpellSight-Live-Protokoll v1.
// Aufruf: node tools/mock-server/server.mjs [--scenario <name|all>] [--speed 1] [--loop] [--port 19420] [--list]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createValidator } from '../lib/validate.mjs';
import { createWsServer } from './ws-server.mjs';
import { buildScenario, SCENARIO_NAMES } from './scenarios.mjs';

const schema = JSON.parse(readFileSync(new URL('../../protocol/schema.json', import.meta.url), 'utf8'));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function startMockServer({ port = 19420, names = ['combat'], speed = 1, loop = false, log = () => {} } = {}) {
  const validator = createValidator(schema);
  const sessions = new Map();
  for (const name of names) {
    const msgs = buildScenario(name);
    const errors = msgs.flatMap((m, i) => validator.validateMessage(m).map((e) => `${name}#${i}: ${e}`));
    if (errors.length > 0) {
      throw new Error(`Szenario "${name}" verletzt das Schema:\n${errors.slice(0, 10).join('\n')}`);
    }
    sessions.set(name, msgs);
  }

  async function play(client) {
    do {
      for (const name of names) {
        const start = performance.now();
        log(`Szenario "${name}" startet`);
        for (const msg of sessions.get(name)) {
          const wait = msg.t / speed - (performance.now() - start);
          if (wait > 0) await sleep(wait);
          if (client.closed) return;
          client.send(JSON.stringify(msg));
        }
        await sleep(2000 / speed);
        if (client.closed) return;
      }
    } while (loop && !client.closed);
  }

  const server = createWsServer({
    host: '127.0.0.1',
    path: '/ws',
    onConnection(client) {
      log('Cockpit verbunden');
      play(client).catch((err) => log(`Wiedergabefehler: ${err.message}`));
    },
  });
  const actualPort = await server.listen(port);
  return { port: actualPort, close: () => server.close() };
}

function parseArgs(argv) {
  const opts = { scenario: 'combat', speed: 1, loop: false, port: 19420, list: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--scenario') opts.scenario = argv[++i];
    else if (arg === '--speed') opts.speed = Number(argv[++i]);
    else if (arg === '--port') opts.port = Number(argv[++i]);
    else if (arg === '--loop') opts.loop = true;
    else if (arg === '--list') opts.list = true;
    else throw new Error(`Unbekanntes Argument: ${arg}`);
  }
  if (!(opts.speed > 0)) throw new Error('--speed muss größer als 0 sein.');
  if (!Number.isInteger(opts.port) || opts.port < 0 || opts.port > 65535) throw new Error('--port ungültig.');
  return opts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.list) {
      console.log(SCENARIO_NAMES.join('\n'));
    } else {
      const names = opts.scenario === 'all' ? SCENARIO_NAMES : [opts.scenario];
      const srv = await startMockServer({ ...opts, names, log: (m) => console.log(`[mock] ${m}`) });
      console.log(`[mock] ws://127.0.0.1:${srv.port}/ws | Szenarien: ${names.join(', ')} | Tempo ${opts.speed}x${opts.loop ? ' | Schleife' : ''}`);
      process.on('SIGINT', () => srv.close().then(() => process.exit(0)));
    }
  } catch (err) {
    console.error(`FEHLER: ${err.message}`);
    process.exit(1);
  }
}
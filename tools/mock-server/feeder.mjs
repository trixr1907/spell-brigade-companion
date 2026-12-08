// Feeder (Option B): verbindet sich als WebSocket-Client mit dem Cockpit auf
// ws://127.0.0.1:19420/ws und spielt Szenarien ab. Nutzt den WebSocket-Client,
// der in Node 22 eingebaut ist, daher keine Abhängigkeiten.
// Aufruf: node tools/mock-server/feeder.mjs [--scenario <name|all>] [--speed 1] [--url <ws-url>] [--loop] [--list]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createValidator } from '../lib/validate.mjs';
import { buildScenario, SCENARIO_NAMES } from './scenarios.mjs';

const schema = JSON.parse(readFileSync(new URL('../../protocol/schema.json', import.meta.url), 'utf8'));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const DEFAULT_URL = 'ws://127.0.0.1:19420/ws';

export async function playScenarios({ url = DEFAULT_URL, names = ['combat'], speed = 1, loop = false, log = () => {} } = {}) {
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

  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error(`Keine Verbindung zu ${url}. Läuft das Cockpit?`)), { once: true });
  });
  log(`verbunden mit ${url}`);

  try {
    do {
      for (const name of names) {
        const start = performance.now();
        log(`Szenario "${name}" startet`);
        for (const msg of sessions.get(name)) {
          const wait = msg.t / speed - (performance.now() - start);
          if (wait > 0) await sleep(wait);
          if (ws.readyState !== WebSocket.OPEN) throw new Error('Verbindung zum Cockpit verloren');
          ws.send(JSON.stringify(msg));
        }
        await sleep(2000 / speed);
      }
    } while (loop && ws.readyState === WebSocket.OPEN);
  } finally {
    ws.close();
  }
}

function parseArgs(argv) {
  const opts = { scenario: 'combat', speed: 1, loop: false, url: DEFAULT_URL, list: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--scenario') opts.scenario = argv[++i];
    else if (arg === '--speed') opts.speed = Number(argv[++i]);
    else if (arg === '--url') opts.url = argv[++i];
    else if (arg === '--loop') opts.loop = true;
    else if (arg === '--list') opts.list = true;
    else throw new Error(`Unbekanntes Argument: ${arg}`);
  }
  if (!(opts.speed > 0)) throw new Error('--speed muss größer als 0 sein.');
  return opts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.list) {
      console.log(SCENARIO_NAMES.join('\n'));
    } else {
      const names = opts.scenario === 'all' ? SCENARIO_NAMES : [opts.scenario];
      await playScenarios({ ...opts, names, log: (m) => console.log(`[feeder] ${m}`) });
      console.log('[feeder] fertig');
    }
  } catch (err) {
    console.error(`FEHLER: ${err.message}`);
    process.exit(1);
  }
}
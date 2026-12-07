// Prüft protocol/schema.json: gültiges JSON, aufgelöste $ref-Ziele, alle Nachrichtentypen
// und die Schema-Validität aller Mock-Szenarien (inkl. Reihenfolge von seq und t).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createValidator } from './lib/validate.mjs';
import { buildScenario, SCENARIO_NAMES } from './mock-server/scenarios.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(here, '..', 'protocol', 'schema.json');

let schema;
try {
  schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
} catch (err) {
  console.error(`FEHLER: ${schemaPath} ist kein gültiges JSON: ${err.message}`);
  process.exit(1);
}

const defs = schema.$defs ?? {};
const errors = [];

function collectRefs(node, out) {
  if (Array.isArray(node)) {
    for (const item of node) collectRefs(item, out);
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === '$ref' && typeof value === 'string') out.push(value);
      else collectRefs(value, out);
    }
  }
  return out;
}

const refs = collectRefs(schema, []);
for (const ref of refs) {
  if (!ref.startsWith('#/$defs/')) errors.push(`Nicht unterstützte Referenz: ${ref}`);
  else if (!(ref.slice('#/$defs/'.length) in defs)) errors.push(`Unaufgelöste Referenz: ${ref}`);
}

const expectedTypes = ['hello', 'state_snapshot', 'tick_delta', 'combat_event', 'draft_state', 'run_lifecycle'];
for (const type of expectedTypes) {
  if (!Object.values(defs).some((d) => d?.properties?.type?.const === type)) {
    errors.push(`Nachrichtentyp fehlt im Schema: ${type}`);
  }
}

let total = 0;
const seenTypes = new Set();
if (errors.length === 0) {
  const validator = createValidator(schema);
  for (const name of SCENARIO_NAMES) {
    const msgs = buildScenario(name);
    total += msgs.length;
    if (msgs[0]?.type !== 'hello') errors.push(`${name}: erste Nachricht ist kein hello`);
    msgs.forEach((m, i) => {
      seenTypes.add(m.type);
      if (m.seq !== i) errors.push(`${name}#${i}: seq ${m.seq} statt ${i}`);
      if (i > 0 && m.t < msgs[i - 1].t) errors.push(`${name}#${i}: t läuft rückwärts`);
      for (const e of validator.validateMessage(m)) errors.push(`${name}#${i}: ${e}`);
    });
  }
  for (const type of expectedTypes) {
    if (!seenTypes.has(type)) errors.push(`Kein Szenario enthält den Nachrichtentyp ${type}`);
  }
}

if (errors.length > 0) {
  console.error(errors.slice(0, 20).map((e) => `FEHLER: ${e}`).join('\n'));
  process.exit(1);
}

console.log(
  `OK: schema.json gültig, ${refs.length} Referenzen aufgelöst, ${expectedTypes.length} Nachrichtentypen, ` +
    `${SCENARIO_NAMES.length} Szenarien mit ${total} schema-validen Nachrichten.`,
);
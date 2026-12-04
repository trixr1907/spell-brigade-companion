import { readFileSync, writeFileSync } from 'node:fs';

const [, , input, output, version] = process.argv;
if (!input || !output) {
  console.error('Aufruf: node gen-names.mjs <loc-de.json> <ausgabe.ts> [Spielversion]');
  process.exit(2);
}

const rows = JSON.parse(readFileSync(input, 'utf8'));

const KEEP = [
  /^SpellName_/,
  /^Element_/,
  /^Character_[A-Za-z]+$/,
  /^Curse_.+_Name_0$/,
  /^Location_Name_/,
  /^Objective_Name_/,
  /^Artifact_\d+_Title$/,
  /^Variant_/,
  /^Stat_/,
  /^Upgrade_/,
  /^Enemy_/,
];
const DROP = [/_Description$/, /_Desc$/, /_Alias$/, /^Character_Locked$/, /Explanation/, /Tooltip/i];

const normalize = (s) => s.trim().toLowerCase().replace(/[\u2018\u2019`]/g, "'");
const clean = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const names = new Map();
const conflicts = [];

function add(en, de, key) {
  const k = normalize(en);
  const v = clean(de);
  if (!k || !v || /\{|\}/.test(v)) return;
  const prev = names.get(k);
  if (prev === undefined) names.set(k, v);
  else if (prev !== v) conflicts.push(`${key}: "${en}" -> "${v}" (behalte "${prev}")`);
}

for (const r of rows) {
  if (!r.key || !KEEP.some((re) => re.test(r.key)) || DROP.some((re) => re.test(r.key))) continue;
  const en = clean(r.en);
  if (en.length > 60) continue;
  add(en, r.de, r.key);
  if (r.key.startsWith('Location_Name_')) {
    add(en.replace(/^The\s+/, ''), clean(r.de), r.key);
  }
  if (r.key.startsWith('Enemy_') && en.includes(',')) {
    add(en.split(',')[0], clean(r.de).split(',')[0], r.key);
  }
}

const entries = [...names.entries()].sort(([a], [b]) => a.localeCompare(b));
const body = entries.map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n');

const ts = `/**
 * Deutsche In-Game-Namen, automatisch erzeugt aus den Lokalisierungstabellen des Spiels
 * (localization-string-tables-english/german, Spielversion ${version ?? 'unbekannt'}).
 * Schlüssel sind normalisierte englische Originalnamen (klein, gerade Apostrophe).
 * Nicht von Hand bearbeiten, sondern neu erzeugen.
 */
const NAMES_DE: Readonly<Record<string, string>> = {
${body}
};

function normalize(name: string): string {
  return name.trim().toLowerCase().replace(/[\\u2018\\u2019\`]/g, "'");
}

/**
 * Deutscher In-Game-Name zu einem englischen Originalnamen.
 * Gibt undefined zurück, wenn das Spiel keinen deutschen Namen kennt oder er identisch ist.
 */
export function gameNameDe(name: string): string | undefined {
  const de: string | undefined = NAMES_DE[normalize(name)];
  if (de === undefined || normalize(de) === normalize(name)) return undefined;
  return de;
}
`;

writeFileSync(output, ts, 'utf8');
console.log(`Einträge: ${entries.length}, Konflikte: ${conflicts.length}`);
conflicts.slice(0, 20).forEach((c) => console.log('  ' + c));
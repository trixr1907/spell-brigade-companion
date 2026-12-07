// Minimaler JSON-Schema-Validator für protocol/schema.json (ohne externe Abhängigkeiten).
// Unterstützt: $ref (#/$defs/...), oneOf, const, enum, type, minimum, maximum, pattern,
// required, properties, additionalProperties, propertyNames, items.

export function createValidator(schema) {
  const defs = schema.$defs ?? {};

  function resolveRef(ref) {
    if (!ref.startsWith('#/$defs/')) throw new Error(`Nicht unterstützte Referenz: ${ref}`);
    const def = defs[ref.slice('#/$defs/'.length)];
    if (!def) throw new Error(`Unaufgelöste Referenz: ${ref}`);
    return def;
  }

  function typeOk(type, v) {
    switch (type) {
      case 'object':
        return v !== null && typeof v === 'object' && !Array.isArray(v);
      case 'array':
        return Array.isArray(v);
      case 'string':
        return typeof v === 'string';
      case 'number':
        return typeof v === 'number' && Number.isFinite(v);
      case 'integer':
        return Number.isInteger(v);
      case 'boolean':
        return typeof v === 'boolean';
      case 'null':
        return v === null;
      default:
        throw new Error(`Unbekannter Schematyp: ${type}`);
    }
  }

  function validate(s, v, path) {
    if (s.$ref) return validate(resolveRef(s.$ref), v, path);
    const errs = [];

    if (s.oneOf) {
      const results = s.oneOf.map((branch) => validate(branch, v, path));
      const matches = results.filter((r) => r.length === 0).length;
      if (matches !== 1) {
        const hints = results.map((r) => r[0] ?? 'ok').join(' | ');
        errs.push(`${path}: ${matches} von ${s.oneOf.length} Alternativen passen (erwartet: genau 1). ${hints}`);
      }
    }
    if ('const' in s && v !== s.const) {
      errs.push(`${path}: erwartet ${JSON.stringify(s.const)}, erhalten ${JSON.stringify(v)}`);
    }
    if (s.enum && !s.enum.includes(v)) {
      errs.push(`${path}: ${JSON.stringify(v)} ist nicht in der Aufzählung`);
    }
    if (s.type && !typeOk(s.type, v)) {
      errs.push(`${path}: Typ ${s.type} erwartet`);
      return errs;
    }
    if (typeof v === 'number') {
      if (s.minimum !== undefined && v < s.minimum) errs.push(`${path}: ${v} < Minimum ${s.minimum}`);
      if (s.maximum !== undefined && v > s.maximum) errs.push(`${path}: ${v} > Maximum ${s.maximum}`);
    }
    if (typeof v === 'string' && s.pattern && !new RegExp(s.pattern).test(v)) {
      errs.push(`${path}: "${v}" passt nicht auf ${s.pattern}`);
    }
    if (Array.isArray(v) && s.items) {
      v.forEach((item, i) => errs.push(...validate(s.items, item, `${path}[${i}]`)));
    }
    if (typeOk('object', v)) {
      for (const key of s.required ?? []) {
        if (!(key in v)) errs.push(`${path}: Pflichtfeld "${key}" fehlt`);
      }
      for (const [key, val] of Object.entries(v)) {
        const sub = `${path}.${key}`;
        if (s.propertyNames) errs.push(...validate(s.propertyNames, key, `${sub}(Schlüssel)`));
        if (s.properties && key in s.properties) {
          errs.push(...validate(s.properties[key], val, sub));
        } else if (s.additionalProperties === false) {
          errs.push(`${sub}: unbekanntes Feld`);
        } else if (s.additionalProperties && typeof s.additionalProperties === 'object') {
          errs.push(...validate(s.additionalProperties, val, sub));
        }
      }
    }
    return errs;
  }

  /** Validiert eine Protokollnachricht anhand ihres `type`-Felds. Gibt eine Fehlerliste zurück. */
  function validateMessage(msg) {
    const branches = (schema.oneOf ?? []).map((b) => resolveRef(b.$ref));
    const branch = branches.find((d) => d.properties?.type?.const === msg?.type);
    if (!branch) return [`$: unbekannter Nachrichtentyp ${JSON.stringify(msg?.type)}`];
    return validate(branch, msg, '$');
  }

  return { validate, validateMessage };
}
// Typdeklaration für scenarios.mjs, damit TypeScript-Tests die Mock-Szenarien importieren können.

/** Eine Nachricht im Envelope {v, type, seq, t, data} aus protocol/schema.json. */
export interface ScenarioMessage {
  v: number;
  type: string;
  seq: number;
  t: number;
  data: unknown;
}

export const SCENARIO_NAMES: string[];

export function buildScenario(name: string): ScenarioMessage[];
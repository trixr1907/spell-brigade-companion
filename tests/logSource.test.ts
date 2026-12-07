import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LineSplitter } from '../src/platform/logSource';
import type { LogSourceListener } from '../src/platform/logSource';
import { createTail } from '../src/platform/webLogSource';

/** Simulierte Player.log, die wächst, neu angelegt wird oder beim Lesen fehlschlägt. */
class FakeLog {
  readonly name = 'Player.log';
  failWith: Error | null = null;
  private bytes = new Uint8Array(0);

  append(data: string | Uint8Array): void {
    const add = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    const next = new Uint8Array(this.bytes.length + add.length);
    next.set(this.bytes);
    next.set(add, this.bytes.length);
    this.bytes = next;
  }

  replace(text: string): void {
    this.bytes = new Uint8Array(0);
    this.append(text);
  }

  async getFile(): Promise<File> {
    if (this.failWith) throw this.failWith;
    return Object.assign(new Blob([this.bytes]), { name: this.name, lastModified: 1 }) as unknown as File;
  }
}

function recorder() {
  const events: string[] = [];
  const errors: unknown[] = [];
  const listener: LogSourceListener = {
    onReset: () => {
      events.push('reset');
    },
    onLines: (lines) => {
      events.push(...lines);
    },
    onError: (e) => {
      errors.push(e);
    },
  };
  return { events, errors, listener };
}

test('LineSplitter hält unvollständige Zeilen zurück, auch bei geteiltem CRLF', () => {
  const s = new LineSplitter();
  assert.deepEqual(s.push('a\r'), []);
  assert.deepEqual(s.push('\nb'), ['a']);
  assert.deepEqual(s.push('c\n'), ['bc']);
  assert.deepEqual(s.push('rest'), []);
  assert.deepEqual(s.end(), ['rest']);
  assert.deepEqual(s.end(), []);
});

test('Tail liest nur angehängte, vollständige Zeilen', async () => {
  const log = new FakeLog();
  const { events, listener } = recorder();
  const tail = createTail(log, listener);
  log.append('eins\nzwei\ndr');
  await tail.poll();
  assert.deepEqual(events, ['reset', 'eins', 'zwei']);
  await tail.poll();
  assert.deepEqual(events, ['reset', 'eins', 'zwei']);
  log.append('ei\n');
  await tail.poll();
  assert.deepEqual(events, ['reset', 'eins', 'zwei', 'drei']);
});

test('Tail beginnt von vorn, wenn die Datei kürzer wird', async () => {
  const log = new FakeLog();
  const { events, listener } = recorder();
  const tail = createTail(log, listener);
  log.append('alt1\nalt2\n');
  await tail.poll();
  log.replace('neu\n');
  await tail.poll();
  assert.deepEqual(events, ['reset', 'alt1', 'alt2', 'reset', 'neu']);
});

test('Tail setzt UTF-8-Zeichen über zwei Lesevorgänge zusammen', async () => {
  const log = new FakeLog();
  const { events, listener } = recorder();
  const tail = createTail(log, listener);
  const bytes = new TextEncoder().encode('Grüße\n');
  log.append(bytes.slice(0, 3));
  await tail.poll();
  log.append(bytes.slice(3));
  await tail.poll();
  assert.deepEqual(events, ['reset', 'Grüße']);
});

test('NotReadableError wird übergangen, andere Fehler beenden die Quelle', async () => {
  const log = new FakeLog();
  const { events, errors, listener } = recorder();
  const tail = createTail(log, listener);

  log.failWith = new DOMException('Datei gesperrt', 'NotReadableError');
  await tail.poll();
  assert.equal(errors.length, 0);

  log.failWith = null;
  log.append('x\n');
  await tail.poll();
  assert.deepEqual(events, ['reset', 'x']);

  log.failWith = new Error('weg');
  await tail.poll();
  assert.equal(errors.length, 1);

  log.failWith = null;
  log.append('y\n');
  await tail.poll();
  assert.deepEqual(events, ['reset', 'x']);
});
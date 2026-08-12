import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bucketKey,
  dedupeResponses,
  loadJsonl,
  normalizeText,
  similarity,
  toJsonl,
} from '../src/dedupe.ts';

test('normalizeText collapses case and punctuation', () => {
  assert.equal(normalizeText('  The ABI, artifact! '), 'the abi artifact');
});

test('bucketKey uses leading tokens', () => {
  assert.equal(bucketKey('The ABI artifact is missing', 3), 'the abi artifact');
  assert.equal(bucketKey('', 3), '');
});

test('similarity compares token sets', () => {
  assert.equal(similarity('alpha beta', 'alpha beta'), 1);
  assert.equal(similarity('alpha beta', 'gamma delta'), 0);
});

test('loadJsonl accepts objects and strings', () => {
  const records = loadJsonl('{"id":"a","text":"one"}\n"two"\n');
  assert.equal(records.length, 2);
  assert.equal(records[0].id, 'a');
  assert.equal(records[1].text, 'two');
});

test('loadJsonl rejects malformed lines', () => {
  assert.throws(() => loadJsonl('{"id":"a"}\n'), /text field/);
});

test('dedupeResponses keeps first by default', () => {
  const records = [
    { id: 'a', text: 'The ABI artifact is missing.' },
    { id: 'b', text: 'the ABI artifact is missing' },
    { id: 'c', text: 'Check the artifact path.' },
  ];
  const result = dedupeResponses(records, { bucket: 3, threshold: 0.8, keep: 'first' });
  assert.deepEqual(result.kept.map((record) => record.id), ['a', 'c']);
  assert.equal(result.removed, 1);
});

test('dedupeResponses can keep last', () => {
  const records = [
    { id: 'a', text: 'alpha beta gamma' },
    { id: 'b', text: 'alpha beta gamma delta' },
  ];
  const result = dedupeResponses(records, { bucket: 3, threshold: 0.5, keep: 'last' });
  assert.deepEqual(result.kept.map((record) => record.id), ['b']);
});

test('toJsonl writes trailing newline', () => {
  assert.equal(toJsonl([{ id: 'a', text: 'one' }]), '{"id":"a","text":"one"}\n');
});

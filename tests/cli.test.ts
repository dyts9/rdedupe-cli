import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs } from '../src/cli.ts';

test('parseArgs applies defaults', () => {
  const options = parseArgs(['responses.jsonl']);
  assert.equal(options.input, 'responses.jsonl');
  assert.equal(options.bucket, 3);
  assert.equal(options.threshold, 0.8);
  assert.equal(options.keep, 'first');
});

test('parseArgs accepts explicit flags', () => {
  const options = parseArgs([
    'responses.jsonl',
    '--bucket',
    '2',
    '--threshold',
    '0.6',
    '--keep',
    'last',
    '--summary',
  ]);
  assert.equal(options.bucket, 2);
  assert.equal(options.threshold, 0.6);
  assert.equal(options.keep, 'last');
  assert.equal(options.summary, true);
});

test('parseArgs rejects a bad bucket', () => {
  assert.throws(() => parseArgs(['responses.jsonl', '--bucket', '0']), /positive integer/);
});

test('parseArgs rejects unknown flags', () => {
  assert.throws(() => parseArgs(['responses.jsonl', '--nope']), /unknown flag/);
});

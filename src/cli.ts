import { readFileSync, writeFileSync } from 'node:fs';
import { dedupeResponses, loadJsonl, toJsonl, type ResponseRecord } from './dedupe.ts';

export interface CliOptions {
  input: string;
  bucket: number;
  threshold: number;
  keep: 'first' | 'last';
  summary: boolean;
  out?: string;
  help: boolean;
}

const USAGE = `Usage: rdedupe <responses.jsonl> [options]

Options:
  --bucket <n>        leading tokens for bucket key (default: 3)
  --threshold <ratio> token Jaccard threshold (default: 0.8)
  --keep first|last   record to keep in a duplicate group (default: first)
  --summary           print counts to stderr
  --out <path>        write JSONL to a file
  --help              show this message
`;

function requireValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith('--')) {
    throw new Error(`${flag} needs a value`);
  }
  return value;
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    input: '',
    bucket: 3,
    threshold: 0.8,
    keep: 'first',
    summary: false,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help') {
      options.help = true;
      continue;
    }
    if (arg === '--summary') {
      options.summary = true;
      continue;
    }
    if (arg === '--bucket') {
      const value = requireValue(argv, index, arg);
      const parsed = Number.parseInt(value, 10);
      if (!Number.isFinite(parsed) || parsed < 1) {
        throw new Error('--bucket must be a positive integer');
      }
      options.bucket = parsed;
      index += 1;
      continue;
    }
    if (arg === '--threshold') {
      const value = requireValue(argv, index, arg);
      const parsed = Number.parseFloat(value);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1) {
        throw new Error('--threshold must be greater than 0 and at most 1');
      }
      options.threshold = parsed;
      index += 1;
      continue;
    }
    if (arg === '--keep') {
      const value = requireValue(argv, index, arg);
      if (value !== 'first' && value !== 'last') {
        throw new Error('--keep must be first or last');
      }
      options.keep = value;
      index += 1;
      continue;
    }
    if (arg === '--out') {
      options.out = requireValue(argv, index, arg);
      index += 1;
      continue;
    }
    if (arg.startsWith('--')) {
      throw new Error(`unknown flag: ${arg}`);
    }
    if (options.input.length > 0) {
      throw new Error('only one input file is supported');
    }
    options.input = arg;
  }

  if (!options.help && options.input.length === 0) {
    throw new Error('missing input file');
  }
  return options;
}

export function runCli(argv: string[], stdout = process.stdout, stderr = process.stderr): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    stderr.write(`rdedupe: ${(error as Error).message}\n`);
    return 2;
  }

  if (options.help) {
    stdout.write(USAGE);
    return 0;
  }

  try {
    const source = readFileSync(options.input, 'utf8');
    const records: ResponseRecord[] = loadJsonl(source);
    const result = dedupeResponses(records, options);
    const output = toJsonl(result.kept);
    if (options.out) {
      writeFileSync(options.out, output, 'utf8');
    } else {
      stdout.write(output);
    }
    if (options.summary) {
      stderr.write(
        `kept=${result.kept.length} removed=${result.removed} groups=${result.groups.length}\n`,
      );
    }
    return 0;
  } catch (error) {
    stderr.write(`rdedupe: ${(error as Error).message}\n`);
    return 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exitCode = runCli(process.argv.slice(2));
}

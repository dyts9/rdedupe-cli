# rdedupe-cli

`rdedupe` reads JSONL model responses and removes near-duplicates inside normalized similarity buckets. It is a small TypeScript CLI with no runtime dependencies.

## Quick start

```sh
git clone https://github.com/dyts9/rdedupe-cli
cd rdedupe-cli
node --experimental-strip-types src/cli.ts responses.jsonl --bucket 3
```

Node 22+ is required for type stripping.

## Input

Each line is a JSON object with a `text` field. `id` and `model` are preserved.

```json
{"id":"r1","model":"m1","text":"The abi artifact is missing."}
{"id":"r2","model":"m1","text":"the ABI artifact is missing"}
{"id":"r3","model":"m2","text":"Check the artifact path."}
```

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--bucket <n>` | `3` | Number of leading normalized tokens used to form a bucket. |
| `--threshold <ratio>` | `0.8` | Token Jaccard score needed to treat two records as duplicates. |
| `--keep first or last` | `first` | Keep the first or last record in a duplicate group. |
| `--summary` | off | Write kept, removed, and group counts to stderr. |
| `--out <path>` | stdout | Write deduplicated JSONL to a file. |
| `--help` | off | Print usage and exit. |

Exit codes: `0` success, `1` input or processing error, `2` invalid arguments.

## Sample output

```sh
node --experimental-strip-types src/cli.ts responses.jsonl --bucket 3 --summary
```

```json
{"id":"r1","model":"m1","text":"The abi artifact is missing."}
{"id":"r3","model":"m2","text":"Check the artifact path."}
```

```text
kept=2 removed=1 groups=2
```

## Development

```sh
npm test
npm run check
```

The test suite uses `node:test` and covers normalization, bucketing, duplicate groups, and malformed JSONL.

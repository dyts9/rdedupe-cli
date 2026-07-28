export interface ResponseRecord {
  id?: string;
  text: string;
  model?: string;
  [key: string]: unknown;
}

export interface DedupeOptions {
  bucket: number;
  threshold: number;
  keep: 'first' | 'last';
}

export interface DedupeGroup {
  bucket: string;
  representative: ResponseRecord;
  removed: string[];
}

export interface DedupeResult {
  kept: ResponseRecord[];
  groups: DedupeGroup[];
  removed: number;
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(text: string): string[] {
  const normalized = normalizeText(text);
  return normalized.length === 0 ? [] : normalized.split(' ');
}

export function bucketKey(text: string, bucket: number): string {
  const size = Math.max(1, Math.trunc(bucket));
  const tokens = tokenize(text);
  return tokens.slice(0, size).join(' ');
}

export function similarity(left: string, right: string): number {
  const a = new Set(tokenize(left));
  const b = new Set(tokenize(right));
  if (a.size === 0 && b.size === 0) {
    return 1;
  }
  let overlap = 0;
  for (const token of a) {
    if (b.has(token)) {
      overlap += 1;
    }
  }
  const union = a.size + b.size - overlap;
  return union === 0 ? 1 : overlap / union;
}

export function recordId(record: ResponseRecord, index: number): string {
  return typeof record.id === 'string' && record.id.length > 0
    ? record.id
    : `line-${index + 1}`;
}

function isRecord(value: unknown): value is ResponseRecord {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return typeof candidate.text === 'string';
}

export function parseResponseLine(line: string, lineNumber: number): ResponseRecord {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    throw new Error(`line ${lineNumber}: invalid JSON`);
  }
  if (typeof parsed === 'string') {
    return { text: parsed };
  }
  if (!isRecord(parsed)) {
    throw new Error(`line ${lineNumber}: expected an object with a text field`);
  }
  return parsed;
}

export function loadJsonl(source: string): ResponseRecord[] {
  const records: ResponseRecord[] = [];
  const lines = source.split(/\r?\n/);
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.length > 0) {
      records.push(parseResponseLine(trimmed, index + 1));
    }
  });
  return records;
}

export function dedupeResponses(
  records: ResponseRecord[],
  options: DedupeOptions,
): DedupeResult {
  const groups: DedupeGroup[] = [];
  const byBucket = new Map<string, DedupeGroup[]>();

  records.forEach((record, index) => {
    const key = bucketKey(record.text, options.bucket);
    const candidates = byBucket.get(key) ?? [];
    const match = candidates.find(
      (group) => similarity(group.representative.text, record.text) >= options.threshold,
    );

    if (!match) {
      const group: DedupeGroup = {
        bucket: key,
        representative: record,
        removed: [],
      };
      candidates.push(group);
      byBucket.set(key, candidates);
      groups.push(group);
      return;
    }

    const id = recordId(record, index);
    if (options.keep === 'last') {
      match.removed.push(recordId(match.representative, index));
      match.representative = record;
    } else {
      match.removed.push(id);
    }
  });

  return {
    kept: groups.map((group) => group.representative),
    groups,
    removed: groups.reduce((total, group) => total + group.removed.length, 0),
  };
}

export function toJsonl(records: ResponseRecord[]): string {
  return records.map((record) => JSON.stringify(record)).join('\n') + (records.length > 0 ? '\n' : '');
}

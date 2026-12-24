import type { ReplacementRule } from '../../storage/db';
import { matchRules } from './replacement';
export interface Projection { text: string; offsets: number[] }

export function projectText(text: string, rules: ReplacementRule[] = []): Projection {
  if (!rules.length) return { text, offsets: Array.from({length: text.length + 1}, (_, i) => i) };
  let result = '';
  const offsets: number[] = [];
  let cursor = 0;
  function appendOriginal(end: number) {
    result += text.slice(cursor, end);
    for (let i = cursor; i < end; i++) offsets.push(i);
  }
  for (const match of matchRules(text, rules)) {
    appendOriginal(match.start);
    const replacement = match.rule.replacementText;
    result += replacement;
    for (let i = 0; i < replacement.length; i++) offsets.push(match.start + Math.floor(i * (match.end - match.start) / Math.max(1, replacement.length)));
    cursor = match.end;
  }
  appendOriginal(text.length);
  offsets.push(text.length);
  return { text: result, offsets };
}

import type { ReplacementRule } from '../../storage/db';
import { normalizeWithOffsets } from '../normalize/source-map';

interface Match { start: number; end: number; rule: ReplacementRule }
const wordCharacter = /[\p{L}\p{N}\p{M}_]/u;
function wholeWord(text: string, start: number, end: number) {
  const previous = start > 0 && /[\uDC00-\uDFFF]/.test(text[start-1]) ? start-2 : start-1;
  const before = previous >= 0 ? String.fromCodePoint(text.codePointAt(previous)!) : '';
  const after = end < text.length ? String.fromCodePoint(text.codePointAt(end)!) : ''; 
  return !wordCharacter.test(before) && !wordCharacter.test(after);
}

export function matchRules(text: string, rules: ReplacementRule[]): Match[] {
  const matches: Match[] = [];
  const exact = normalizeWithOffsets(text);
  const folded = rules.some(rule => !rule.caseSensitive) ? normalizeWithOffsets(text, true) : exact;
  for (const rule of rules) {
    if (!rule.enabled || rule.deleted || !rule.sourceText) continue;
    const source = rule.caseSensitive ? exact : folded;
    const needle = rule.caseSensitive ? rule.sourceText.normalize('NFC') : rule.sourceText.normalize('NFC').toLocaleLowerCase('vi');
    if (!needle) continue;
    for (let position = source.text.indexOf(needle); position >= 0; position = source.text.indexOf(needle, position + 1)) {
      const start = source.offsets[position], end = source.offsets[position + needle.length];
      if (start === end || (rule.wholeWord && !wholeWord(text, start, end))) continue;
      matches.push({ start, end, rule });
    }
  }
  const priority = (rule: ReplacementRule) => rule.dictionaryId === 'global' ? 0 : 1;
  matches.sort((a, b) => a.start - b.start || priority(b.rule) - priority(a.rule) || b.end - a.end || a.rule.id.localeCompare(b.rule.id));
  const accepted: Match[] = [];
  let end = 0;
  for (const match of matches) {
    if (match.start < end) continue;
    accepted.push(match);
    end = match.end;
  }
  return accepted;
}

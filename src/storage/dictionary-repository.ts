import { db, type ReplacementRule } from './db';
export const dictionaryId = (documentId?: string) => documentId ? `document:${documentId}` : 'global';
export async function activeRules(documentId: string) {
  const doc = await db.documents.get(documentId);
  return (await db.rules.where('dictionaryId').anyOf(doc?.globalDictionaryEnabled === false ? [dictionaryId(documentId)] : ['global', dictionaryId(documentId)]).toArray()).filter(rule => rule.enabled && !rule.deleted);
}
export interface RuleInput { sourceText: string; replacementText: string; caseSensitive: boolean; wholeWord: boolean; enabled: boolean }
export function validateRule(input: RuleInput) {
  if (!input.sourceText.trim()) throw Error('Từ gốc không được để trống.');
  if (input.sourceText.length > 500 || input.replacementText.length > 10000) throw Error('Quy tắc quá dài.');
  return {...input, sourceText: input.sourceText.normalize('NFC'), replacementText: input.replacementText.normalize('NFC')};
}
export async function saveRule(scope: string, input: RuleInput, existingId?: string) {
  const value = validateRule(input);
  return db.transaction('rw', [db.rules, db.dictionaries, db.undo], async () => {
    const previous = await db.rules.where('dictionaryId').equals(scope).toArray();
    const duplicate = previous.find(r => !r.deleted && r.id !== existingId && r.caseSensitive === value.caseSensitive && r.wholeWord === value.wholeWord && (r.caseSensitive ? r.sourceText === value.sourceText : r.sourceText.toLowerCase() === value.sourceText.toLowerCase()));
    if (duplicate) throw Error('Quy tắc từ gốc này đã tồn tại trong từ điển.');
    const id = existingId ?? crypto.randomUUID();
    await db.undo.put({id: scope, dictionaryId: scope, changeId: crypto.randomUUID(), previousValues: previous, currentHeads: []});
    const old = previous.find(r => r.id === id);
    await db.rules.put({...old, ...value, id, dictionaryId: scope});
    const dict = await db.dictionaries.get(scope);
    await db.dictionaries.put({id: scope, scope: scope === 'global' ? 'global' : 'document', documentId: scope === 'global' ? undefined : scope.slice(9), enabled: true, currentRevision: (dict?.currentRevision ?? 0) + 1});
    return id;
  });
}
export async function removeRule(rule: ReplacementRule) {
  await db.transaction('rw', [db.rules, db.undo], async () => {
    const previous = await db.rules.where('dictionaryId').equals(rule.dictionaryId).toArray();
    await db.undo.put({id: rule.dictionaryId, dictionaryId: rule.dictionaryId, changeId: crypto.randomUUID(), previousValues: previous, currentHeads: []});
    await db.rules.update(rule.id, {deleted: true, enabled: false});
  });
}
export async function undoDictionary(scope: string) {
  await db.transaction('rw', [db.rules, db.undo], async () => {
    const previous = await db.undo.get(scope);
    if (!previous) return;
    const current = await db.rules.where('dictionaryId').equals(scope).toArray();
    const oldIds = new Set(previous.previousValues.map(r => r.id));
    for (const rule of current) if (!oldIds.has(rule.id)) await db.rules.update(rule.id, {deleted:true,enabled:false});
    await db.rules.bulkPut(previous.previousValues);
    await db.undo.delete(scope);
  });
}

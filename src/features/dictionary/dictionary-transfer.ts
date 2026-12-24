import { validateRule, type RuleInput, saveRule } from '../../storage/dictionary-repository';
import type { ReplacementRule } from '../../storage/db';
export function dictionaryExport(rules: ReplacementRule[]) {
  return new Blob([JSON.stringify({schemaVersion:1,rules:rules.filter(r=>!r.deleted).map(({sourceText,replacementText,caseSensitive,wholeWord,enabled})=>({sourceText,replacementText,caseSensitive,wholeWord,enabled}))},null,2)], {type:'application/json'});
}
export function parseDictionary(text:string):RuleInput[] {
  const value:unknown=JSON.parse(text);
  if (!value || typeof value!=='object' || !('schemaVersion' in value) || value.schemaVersion!==1 || !('rules' in value) || !Array.isArray(value.rules) || value.rules.length>100000) throw Error('Tệp từ điển không hợp lệ.');
  return value.rules.map(rule=>{
    if (typeof rule?.sourceText!=='string' || typeof rule?.replacementText!=='string' || typeof rule?.caseSensitive!=='boolean' || typeof rule?.wholeWord!=='boolean' || typeof rule?.enabled!=='boolean') throw Error('Quy tắc không hợp lệ.');
    return validateRule({sourceText:rule.sourceText,replacementText:rule.replacementText,caseSensitive:rule.caseSensitive,wholeWord:rule.wholeWord,enabled:rule.enabled});
  });
}
export async function importDictionary(scope:string, rules:RuleInput[], existing:ReplacementRule[], overwrite:boolean) {
  for(const rule of rules){const match=existing.find(r=>!r.deleted&&r.sourceText===rule.sourceText&&r.caseSensitive===rule.caseSensitive&&r.wholeWord===rule.wholeWord);if(match&&!overwrite)continue;await saveRule(scope,rule,match?.id);}
}
export function downloadBlob(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

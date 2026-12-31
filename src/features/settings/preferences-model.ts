import type {ReadingPreferences} from '../../storage/db';
export const MAX_WORDS_PER_PAGE = 50_000;
export const DEFAULT_PREFERENCES={fontFamily:'Georgia, "Times New Roman", serif',fontSize:21,lineHeight:1.85,paragraphSpacing:1,contentWidth:780,alignment:'left' as 'left'|'justify'|'center',textColor:'',backgroundColor:'',theme:'light' as 'light'|'dark'|'sepia',mode:'scroll' as 'scroll'|'paged',wordsPerPage:500,toolbarAutoHide:false};
export type Preferences=typeof DEFAULT_PREFERENCES & {theme:'light'|'dark'|'sepia';alignment:'left'|'justify'|'center'};
export const READER_THEMES = {
  light: { paper: '#fffdfa', ink: '#252b27' },
  sepia: { paper: '#f3e7cc', ink: '#58442e' },
  dark: { paper: '#1c2522', ink: '#dfe6df' },
};

export function readerColors(prefs: Preferences) {
  const theme = READER_THEMES[prefs.theme] ?? READER_THEMES.light;
  return { paper: prefs.backgroundColor || theme.paper, ink: prefs.textColor || theme.ink };
}

export function validatedPreferences(p:Partial<ReadingPreferences>):Partial<ReadingPreferences>{
 const value={...p};
 if(value.fontSize!==undefined)value.fontSize=Math.min(44,Math.max(12,Math.floor(value.fontSize)));
 if(value.lineHeight!==undefined)value.lineHeight=Math.max(1.2,Math.min(3,value.lineHeight));
 if(value.paragraphSpacing!==undefined)value.paragraphSpacing=Math.max(0,Math.min(3,value.paragraphSpacing));
 if(value.contentWidth!==undefined)value.contentWidth=Math.max(320,Math.min(1800,value.contentWidth));
 if(value.wordsPerPage!==undefined){
  if(Number.isFinite(value.wordsPerPage))value.wordsPerPage=Math.max(1,Math.min(MAX_WORDS_PER_PAGE,Math.floor(value.wordsPerPage)));
  else delete value.wordsPerPage;
 }
 return value;
}

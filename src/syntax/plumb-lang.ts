import type { LanguageRegistration } from 'shiki';
import grammar from './plumb.tmLanguage.json';
import sourceGrammar from './main.tmLanguage.json';

export const plumbLanguage: LanguageRegistration = {
  ...(grammar as unknown as LanguageRegistration),
  name: 'plumb',
};

export const plumbMainLanguage: LanguageRegistration = {
  ...(sourceGrammar as unknown as LanguageRegistration),
  name: 'plumb-main',
  scopeName: 'source.plumb.main',
};

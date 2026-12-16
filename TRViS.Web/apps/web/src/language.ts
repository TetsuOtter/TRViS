/** Display language: the saved Settings choice, otherwise the browser language. */
export type LanguageChoice = 'system' | 'ja' | 'en';
export function readLanguageChoice(): LanguageChoice {
  try {
    const value = JSON.parse(localStorage.getItem('trvis-settings') || '{}').language;
    // Older saves stored the visible label instead of a code.
    if (value === 'ja' || value === '日本語') return 'ja';
    if (value === 'en' || value === 'English') return 'en';
  } catch { /* Fall back to the browser language. */ }
  return 'system';
}
export function isEnglish(): boolean {
  const choice = readLanguageChoice();
  return choice === 'system' ? navigator.language.toLowerCase().startsWith('en') : choice === 'en';
}

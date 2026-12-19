const SCRIPTS: Array<[string, RegExp]> = [
  ['hi', /[\u0900-\u097F]/],
  ['bn', /[\u0980-\u09FF]/],
  ['pa', /[\u0A00-\u0A7F]/],
  ['gu', /[\u0A80-\u0AFF]/],
  ['ta', /[\u0B80-\u0BFF]/],
  ['te', /[\u0C00-\u0C7F]/],
  ['kn', /[\u0C80-\u0CFF]/],
  ['ml', /[\u0D00-\u0D7F]/],
];

/** Light script-based detection. Half B owns real language detection for chat. */
export function guessLanguage(text: string): string {
  for (const [code, re] of SCRIPTS) if (re.test(text)) return code;
  return 'en';
}

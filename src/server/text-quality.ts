// Checks that free-text answers contain real writing, not filler such as
// "aaaaaaaaaaaaaaaaaaaa" or a single word repeated to reach the minimum length.

const WORD_PATTERN = /[a-z0-9][a-z0-9'_.:/-]*/gi;

function words(text: string): string[] {
  return (text.toLowerCase().match(WORD_PATTERN) ?? []).filter((word) => word.length >= 2);
}

/**
 * True when `value` is at least `minLength` characters of plausible prose:
 * several distinct words, a reasonable spread of letters, and no long runs of
 * one repeated character.
 */
export function isMeaningfulText(value: unknown, minLength: number): boolean {
  if (typeof value !== "string") return false;
  const text = value.trim();
  if (text.length < minLength) return false;

  // Long runs such as "aaaaaa" or "------".
  if (/(.)\1{5,}/.test(text)) return false;

  const tokens = words(text);
  const distinctWords = new Set(tokens);
  const requiredDistinct = Math.max(4, Math.floor(minLength / 10));
  if (distinctWords.size < requiredDistinct) return false;

  // Real words need vowels; a string of consonant clusters is keyboard mashing.
  const wordsWithVowels = [...distinctWords].filter(
    (word) => /[aeiouy]/.test(word) || /\d/.test(word),
  );
  if (wordsWithVowels.length < Math.ceil(requiredDistinct * 0.75)) return false;

  const distinctLetters = new Set(text.toLowerCase().replace(/[^a-z]/g, ""));
  return distinctLetters.size >= 10;
}

/** Evidence IDs (upper-cased) that appear anywhere in `text`. */
export function citedIds(text: unknown, candidates: readonly string[]): string[] {
  if (typeof text !== "string") return [];
  const upper = text.toUpperCase();
  return candidates.filter((id) => upper.includes(id.toUpperCase()));
}

// How the search boxes compare what you type with a title: capitals, accents
// and punctuation are ignored, and "&" reads as "and".
const tidy = (text) =>
  text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

// 0 when the title starts with the words, 1 when it has them further in,
// and -1 when it does not have them
export function matchTitle(title, query) {
  const words = tidy(query)
  // only punctuation was typed, so look for it as it is
  if (!words) {
    const at = title.toLowerCase().indexOf(query.trim().toLowerCase())
    return at > 0 ? 1 : at
  }
  const name = tidy(title)
  const at = name.indexOf(words)
  if (at === 0) return 0

  // "spiderman" finds "Spider-Man". Spaces are only ignored from the start of
  // a word, so "heir" does not find "The Irishman".
  const joined = words.replaceAll(' ', '')
  const parts = name.split(' ')
  const from = parts.findIndex((_, i) => parts.slice(i).join('').startsWith(joined))
  if (from === 0) return 0
  return from > 0 || at > 0 ? 1 : -1
}

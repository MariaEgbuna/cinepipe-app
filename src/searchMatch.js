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

// Where the words are in a longer text, such as a review, as [start, end] in
// the text as written, so they can be highlighted. null when they are not
// there. The rules are the same as for titles.
export function findInText(text, query) {
  const words = tidy(query)
  if (!words) return null

  // the text tidied one character at a time, remembering where each came from
  let plain = ''
  const from = []
  const to = []
  let at = 0
  for (const char of text) {
    const end = at + char.length
    let piece = char
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/['’]/g, '')
      .replace(/[^\p{L}\p{N}]/gu, ' ')
    for (const out of piece.split('')) {
      // one space between words is enough
      if (out === ' ' && (plain === '' || plain.endsWith(' '))) continue
      plain += out
      from.push(at)
      to.push(end)
    }
    at = end
  }
  const range = (first, last) => [from[first], to[last]]

  const found = plain.indexOf(words)
  if (found >= 0) return range(found, found + words.length - 1)

  // "spiderman" finds "Spider-Man", starting at the start of a word
  const joined = words.replaceAll(' ', '')
  for (let start = 0; start < plain.length; start += 1) {
    if (start > 0 && plain[start - 1] !== ' ') continue
    let matched = 0
    let i = start
    for (; i < plain.length && matched < joined.length; i += 1) {
      if (plain[i] === ' ') continue
      if (plain[i] !== joined[matched]) break
      matched += 1
    }
    if (matched === joined.length) return range(start, i - 1)
  }
  return null
}

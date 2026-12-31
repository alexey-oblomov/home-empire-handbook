/**
 * Общий порядок имён файлов и папок для дерева учений.
 * README первым, служебные папки с `_` после чисел и букв.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareNames(a, b) {
  /** @param {string} name @returns {number} */
  const rank = (name) => (name === 'README.md' ? 0 : name.startsWith('_') ? 2 : 1)
  const rankDiff = rank(a) - rank(b)
  if (rankDiff !== 0) return rankDiff
  return a.localeCompare(b, 'ru', { numeric: true })
}

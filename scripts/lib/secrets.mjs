/**
 * Высокосигнальные шаблоны секретов для публикуемых данных.
 * Ложные срабатывания на документации недопустимы, поэтому общих слов
 * «пароль»/«токен» без значения и типичных примеров здесь нет.
 */
export const SECRET_PATTERNS = [
  { id: 'private-key', regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/u },
  { id: 'github-token', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/u },
  { id: 'github-fine-grained', regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/u },
  { id: 'aws-access-key', regex: /\bAKIA[0-9A-Z]{16}\b/u },
  { id: 'slack-token', regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/u },
  { id: 'openai-key', regex: /\bsk-[A-Za-z0-9]{32,}\b/u },
  {
    id: 'env-assignment',
    regex: /(?:^|\n)[ \t]*(?:API_KEY|SECRET_KEY|PRIVATE_KEY|ACCESS_TOKEN|PASSWORD)[ \t]*=[ \t]*\S{8,}/u,
  },
]

/**
 * @typedef {Object} SecretHit
 * @property {string} id
 * @property {number[]} lines
 */

/** @param {string} text @returns {SecretHit[]} */
export function findSecrets(text) {
  /** @type {SecretHit[]} */
  const hits = []
  const lines = text.split(/\r\n?|\n/u)
  for (const pattern of SECRET_PATTERNS) {
    if (!pattern.regex.test(text)) continue
    /** @type {number[]} */
    const lineNumbers = []
    for (let index = 0; index < lines.length; index += 1) {
      if (pattern.regex.test(lines[index] ?? '')) lineNumbers.push(index + 1)
    }
    hits.push({ id: pattern.id, lines: lineNumbers })
  }
  return hits
}

/** @param {string} text @param {string} [label] @returns {void} */
export function assertNoSecrets(text, label = 'данные') {
  const hits = findSecrets(text)
  if (hits.length > 0) {
    const detail = hits.map((hit) => `${hit.id} (строки ${hit.lines.join(', ') || '?'})`).join('; ')
    throw new Error(`Похоже на секрет в ${label}: ${detail}`)
  }
}

/**
 * Общие JSDoc-типы генераторов «Хэндбука». Только комментарии, без кода.
 */

/**
 * @typedef {Object} CardRef
 * @property {string} id
 * @property {string} title
 * @property {string} file
 * @property {string | undefined} [owner]
 * @property {string | undefined} [updated]
 * @property {number | undefined} [tome]
 */

/**
 * @typedef {Object} TomeRef
 * @property {number} tome
 * @property {string} folder
 * @property {string} title
 * @property {string | undefined} [owner]
 * @property {number | undefined} [people]
 */

/**
 * @typedef {Object} ProcessRef
 * @property {string} id
 * @property {string} title
 * @property {string} file
 * @property {string | null | undefined} [domain]
 * @property {string | undefined} [owner]
 * @property {string | undefined} [updated]
 */

/**
 * @typedef {Object} ContentBlock
 * @property {string} type
 * @property {string} [text]
 * @property {number} [level]
 * @property {boolean} [ordered]
 * @property {string[]} [items]
 * @property {boolean} [truncated]
 * @property {string[]} [head]
 * @property {string[][]} [rows]
 * @property {string} [language]
 */

/**
 * @typedef {Object} PageDraft
 * @property {string} id
 * @property {string} kind
 * @property {string} group
 * @property {string | null} subgroup
 * @property {string | null} parentId
 * @property {string} title
 * @property {string} navTitle
 * @property {string} heading
 * @property {string} code
 * @property {number} order
 * @property {string | null} owner
 * @property {string | null} updated
 * @property {number | null} people
 * @property {number | null} [tome]
 * @property {string} sourcePath
 * @property {boolean} excerpt
 * @property {ContentBlock[]} blocks
 */

/**
 * @typedef {Object} SampleData
 * @property {string} schemaVersion
 * @property {string} generatedBy
 * @property {{ pages: number, volumes: number, updatedThrough: string | null, peopleTotal: number | null, note: string }} sample
 * @property {Record<string, { src: string, source: string, caption: string, width: number, height: number }>} art
 * @property {PageDraft[]} pages
 */

/**
 * @typedef {Object} FullData
 * @property {string} schemaVersion
 * @property {string} generatedBy
 * @property {Record<string, unknown>} full
 * @property {Record<string, unknown>} art
 * @property {PageDraft[]} pages
 */

export {}

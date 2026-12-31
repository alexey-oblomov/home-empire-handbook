/**
 * Общие преобразования канона для генераторов «Хэндбука».
 * Здесь только чистые функции: чтение вольта остаётся в самих генераторах.
 */

/** Служебные сокращения владельцев в паспортах томов и индексах. */
export const OWNER_ALIASES = {
  cos: 'Глава кабинета',
  cmo: 'Главный врач',
  chro: 'Директор по персоналу',
  cfo: 'Финансовый директор',
  'intel-head': 'Руководитель разведки',
  'pr-director': 'Директор по связям с общественностью',
  'chief-counsel': 'Главный юрисконсульт',
  'chief-auditor': 'Старший аудитор',
  'upravlyayushchiy-zimney-rezidenciyey': 'Управляющий зимней резиденцией',
  owner: 'Собственник',
  // Машинные slug из паспортов/индексов, для которых нет отдельной карточки
  // роли; названия взяты из структурированных `Тома/*.json`.
  'nachalnik-ohrany-ploshchadok': 'Начальник охраны площадок',
  'upravlyayushchiy-stroykoy-gorod': 'Управляющий стройкой: город и остров',
  'upravlyayuschiy-fermami': 'Управляющий фермами',
  'range-commandant': 'Комендант полигона',
  'risk-officer': 'Аналитик по рискам',
  'incident-office': 'Офис инцидентов',
  'continuity-officer': 'Офицер по непрерывности',
  'nachalnik-lichnoy-ohrany': 'Начальник личной охраны',
  'upravlyayuschiy-skladski': 'Управляющий складским хабом',
  'eco-head': 'Руководитель экологии и отходов',
  'rukovoditel-proektnogo-ofisa': 'Руководитель проектного офиса',
  'analitik-po-riskam': 'Аналитик по рискам',
  'sanitarnyy-vrach-food-sa': 'Санитарный врач (Food Safety Officer)',
  'oficer-po-bezopasnosti-p': 'Офицер по безопасности поездок',
}

/** @type {Record<string, string | undefined>} */
const ALIASES = OWNER_ALIASES

/**
 * Разрешает владельца до названия должности.
 * @param {string | null | undefined} rawOwner
 * @param {Map<string, string>} roleTitles
 * @returns {string | null}
 */
export function resolveOwner(rawOwner, roleTitles) {
  if (!rawOwner) return null
  return roleTitles.get(rawOwner) ?? ALIASES[rawOwner] ?? rawOwner
}

/** @param {Record<string, string>} meta @returns {number | null} */
export function parsePeople(meta) {
  const value = Number(meta['people'])
  return Number.isFinite(value) ? value : null
}

/** @param {Record<string, string>} meta @returns {number | null} */
export function parseTome(meta) {
  const value = Number(meta['tome'])
  return Number.isInteger(value) ? value : null
}

/** @param {string} prefix @param {string} id @returns {string} */
export function mapId(prefix, id) {
  return `${prefix}-${id.toLowerCase()}`
}

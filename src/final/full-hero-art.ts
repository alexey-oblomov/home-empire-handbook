import type { ArtItem, Page } from '../domain/model'

const ART = {
  island: {
    src: '/art/h-01-island.webp',
    source: 'assets/Концепт-арты/H-01_Остров_общий_вид.png',
    caption: 'H-01 · концепт-арт острова, не канон',
  },
  residence: {
    src: '/art/h-02-residence.webp',
    source: 'assets/Концепт-арты/H-02_Резиденция_вид_с_моря.png',
    caption: 'H-02 · концепт-арт резиденции, не канон',
  },
  core: {
    src: '/art/h-03-core.webp',
    source: 'assets/Концепт-арты/H-03_Ядро_резиденции_интерьер.png',
    caption: 'H-03 · концепт-арт ядра резиденции, не канон',
  },
  staff: {
    src: '/art/h-04-staff.webp',
    source: 'assets/Концепт-арты/H-04_Штаб_дежурного_старшего_v6.png',
    caption: 'H-04 · концепт-арт штаба, не канон',
  },
  construction: {
    src: '/art/h-05-construction.webp',
    source: 'assets/Концепт-арты/H-05_Стройка_резиденции.png',
    caption: 'H-05 · концепт-арт стройки, не канон',
  },
  quiet: {
    src: '/art/t-01-quiet.webp',
    source: 'assets/Концепт-арты/T-01_Комната_тишины_Кокон.png',
    caption: 'T-01 · концепт-арт комнаты тишины, не канон',
  },
  library: {
    src: '/art/r-02-library.webp',
    source: 'assets/Концепт-арты/R-02_Библиотека_и_кабинет_тишины.png',
    caption: 'R-02 · концепт-арт библиотеки, не канон',
  },
  lounge: {
    src: '/art/r-05-lounge.webp',
    source: 'assets/Концепт-арты/R-05_Комната_отдыха_с_друзьями.png',
    caption: 'R-05 · концепт-арт комнаты отдыха, не канон',
  },
  valleyMap: {
    src: '/art/m-03-valley.webp',
    source: 'assets/Концепт-арты/M-03_Пробная_карта_река_и_поля_наклон.png',
    caption: 'M-03 · пробная карта речной долины, не канон',
  },
  villageMap: {
    src: '/art/m-05-village.webp',
    source: 'assets/Концепт-арты/M-05_Пробная_карта_деревня_сверху_плотнее.png',
    caption: 'M-05 · пробная карта деревни, не канон',
  },
  v02: {
    src: '/art/v-02-security.webp',
    source: 'assets/Концепт-арты/V-02_Безопасность_КПП.png',
    caption: 'V-02 · концепт-арт КПП, не канон',
  },
  v05: {
    src: '/art/v-05-supply.webp',
    source: 'assets/Концепт-арты/V-05_Снабжение_Порт_v2.png',
    caption: 'V-05 · концепт-арт порта, не канон',
  },
  v06: {
    src: '/art/v-06-medicine.webp',
    source: 'assets/Концепт-арты/V-06_Медицина_Клиника.png',
    caption: 'V-06 · концепт-арт клиники, не канон',
  },
  v07: {
    src: '/art/v-07-defense.webp',
    source: 'assets/Концепт-арты/V-07_Оборона_Сектор_v2.png',
    caption: 'V-07 · концепт-арт военного сектора, не канон',
  },
  v08: {
    src: '/art/v-08-intel.webp',
    source: 'assets/Концепт-арты/V-08_Разведка_Штаб.png',
    caption: 'V-08 · концепт-арт разведки, не канон',
  },
  v09: {
    src: '/art/v-09-politics.webp',
    source: 'assets/Концепт-арты/V-09_Политика_Кабинет.png',
    caption: 'V-09 · концепт-арт кабинета, не канон',
  },
  v10: {
    src: '/art/v-10-finance.webp',
    source: 'assets/Концепт-арты/V-10_Финансы_Казначейство_v2.png',
    caption: 'V-10 · концепт-арт казначейства, не канон',
  },
  v12: {
    src: '/art/v-12-people.webp',
    source: 'assets/Концепт-арты/V-12_Люди_Обучение.png',
    caption: 'V-12 · концепт-арт обучения, не канон',
  },
  v13: {
    src: '/art/v-13-contours.webp',
    source: 'assets/Концепт-арты/V-13_Контуры_Аудит_v2.png',
    caption: 'V-13 · концепт-арт аудита, не канон',
  },
  v14: {
    src: '/art/v-14-waves.webp',
    source: 'assets/Концепт-арты/V-14_Волны_Этапы.png',
    caption: 'V-14 · концепт-арт волн, не канон',
  },
  v16: {
    src: '/art/v-16-development.webp',
    source: 'assets/Концепт-арты/V-16_Развитие_Мастерская.png',
    caption: 'V-16 · концепт-арт мастерской, не канон',
  },
} as const satisfies Record<string, ArtItem>

type ArtKey = keyof typeof ART

const VOLUME_ART: Partial<Record<number, ArtKey>> = {
  1: 'staff',
  2: 'v02',
  3: 'residence',
  4: 'island',
  5: 'v05',
  6: 'v06',
  7: 'v07',
  8: 'v08',
  9: 'v09',
  10: 'v10',
  11: 'library',
  12: 'v12',
  13: 'v13',
  14: 'v14',
  15: 'construction',
  16: 'v16',
}

const SECTION_ART: Partial<Record<string, ArtKey>> = {
  sec31: 'residence',
  sec32: 'quiet',
  sec33: 'lounge',
  sec34: 'island',
  sec35: 'residence',
  sec41: 'villageMap',
  sec42: 'valleyMap',
  sec43: 'staff',
  sec44: 'island',
  sec45: 'v05',
  sec46: 'v02',
}

const PROCESS_ART: Partial<Record<string, ArtKey>> = {
  model: 'staff',
  house: 'residence',
  city: 'island',
  security: 'v02',
  supply: 'v05',
  construction: 'construction',
}

function artOf(key: ArtKey | undefined): ArtItem | null {
  return key ? ART[key] : null
}

function artByTome(tome: number | null | undefined): ArtItem | null {
  return typeof tome === 'number' ? artOf(VOLUME_ART[tome]) : null
}

/** Подбирает hero-иллюстрацию для страницы полного канона. */
export function heroArtForFull(page: Page): ArtItem | null {
  if (page.id === 'overview') return ART.island
  if (page.id === 'role-house-manager') return ART.core
  if (page.kind === 'volume') return artOf(VOLUME_ART[page.order])
  if (page.kind === 'section') {
    return artOf(SECTION_ART[page.id]) ?? artByTome(page.tome)
  }
  if (page.group === 'helpers') {
    if (page.kind === 'role' || page.kind === 'protocol') {
      const byTome = artByTome(page.tome)
      if (byTome) return byTome
    }
    if (page.kind === 'scenario') return ART.v13
    if (page.kind === 'succession') return ART.v12
    return ART.library
  }
  if (page.group === 'processes') {
    if (page.kind === 'process-model') return ART.staff
    return artOf(PROCESS_ART[page.subgroup ?? '']) ?? ART.staff
  }
  return null
}

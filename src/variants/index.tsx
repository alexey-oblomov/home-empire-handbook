import type { ComponentType } from 'react'
import type { VariantProps } from './types'
import { V01Codex, V02Swiss, V03Notes, V04FieldManual, V05Newspaper } from './reading'
import { V06Spread, V07Shelf, V08Atlas, V09Navigator, V10Explorer } from './navigation'
import { V11Dispatcher, V12Journal, V13Terminal, V14Rail, V15Tabs } from './work'
import { V16Archive, V17Chancellery, V18Museum, V19CardFile, V20NightArchive } from './image'

export const VARIANT_COMPONENTS: Readonly<Record<string, ComponentType<VariantProps>>> = {
  '01': V01Codex,
  '02': V02Swiss,
  '03': V03Notes,
  '04': V04FieldManual,
  '05': V05Newspaper,
  '06': V06Spread,
  '07': V07Shelf,
  '08': V08Atlas,
  '09': V09Navigator,
  '10': V10Explorer,
  '11': V11Dispatcher,
  '12': V12Journal,
  '13': V13Terminal,
  '14': V14Rail,
  '15': V15Tabs,
  '16': V16Archive,
  '17': V17Chancellery,
  '18': V18Museum,
  '19': V19CardFile,
  '20': V20NightArchive,
}

export function VariantView(props: VariantProps) {
  const Component = VARIANT_COMPONENTS[props.variant.id]
  if (!Component) {
    return (
      <div className="variant-fallback">
        Нет компонента прототипа для варианта {props.variant.id}.
      </div>
    )
  }
  return <Component {...props} />
}

import type { ReactNode } from 'react'
import {
  IconAntenna,
  IconBrain,
  IconBranch,
  IconChat,
  IconChecklist,
  IconClipboardCheck,
  IconDocument,
  IconFiles,
  IconHome,
  IconMonitor,
  IconPalette,
  IconRocket,
  IconSearch,
  IconSettings,
  IconTests,
  IconTimeline,
  IconToolbox,
  IconWorkflow,
} from 'thefactory-ui/web/icons'
import type { NavIconKey } from 'thefactory-ui/headless'

/**
 * Resolves the headless `NavIconKey` set (the structural source of truth in
 * `thefactory-ui/headless`) to this client's icon components. Mirrors web's
 * `navIcons`.
 */
const ICONS: Record<NavIconKey, ReactNode> = {
  home: <IconHome />,
  search: <IconSearch />,
  app: <IconMonitor />,
  files: <IconFiles />,
  design: <IconPalette />,
  notes: <IconDocument />,
  knowledge: <IconBrain />,
  chat: <IconChat />,
  git: <IconBranch />,
  tests: <IconTests />,
  'live-data': <IconAntenna />,
  timeline: <IconTimeline />,
  tools: <IconToolbox />,
  processes: <IconWorkflow />,
  stories: <IconChecklist />,
  tickets: <IconClipboardCheck />,
  deployment: <IconRocket />,
  settings: <IconSettings />,
}

export function navIcon(key: NavIconKey): ReactNode {
  return ICONS[key]
}

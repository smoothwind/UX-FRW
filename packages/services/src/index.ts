export {
  registerCommand,
  unregisterCommand,
  getCommand,
  getAllCommands,
  getAvailableCommands,
  runCommand,
  commandVersion,
} from './command'
export type { Command } from './command'

export {
  normalizeShortcut,
  eventToShortcut,
  findShortcutIssues,
  createShortcutController,
  shortcuts,
  RESERVED_SHORTCUTS,
} from './shortcut'
export type { ShortcutController, ShortcutIssue } from './shortcut'

export { createPreferences } from './preferences'
export type { Preferences, PreferencesOptions } from './preferences'

export { createI18n, provideI18n, useI18n, tryUseI18n } from './i18n'
export type { I18nInstance, I18nOptions, MessageTree } from './i18n'

export { setPlatformAdapter, getPlatformAdapter, createWebWindowControls, createWebWindowPlacement, createWebClipboard } from './platform'
export type {
  PlatformAdapter,
  ClipboardAdapter,
  WindowControls,
  WindowPlacement,
  DesiredWindowBounds,
  DisplayMetricsChangedEvent,
  WindowMaterialOptions,
  ToastIdentityOptions,
  SafeAreaInsets,
} from './platform'

export { copyText, formatCopyCell, formatCopyRow, formatCopyRows, formatCopyColumn, formatClockTime, formatLogEntry, formatLogEntries } from './clipboard'
export type { CopyColumnSpec, CopyLogEntry } from './clipboard'

export { checkViewportHealth, installViewportHealthWatch } from './viewport'
export type { ViewportHealthReport, ViewportHealthWatchOptions } from './viewport'

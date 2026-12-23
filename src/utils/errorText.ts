import { log } from '@/utils/log'

/**
 * What the user reads after something has failed. The messages meant for the user are in Chinese; the English ones
 * come from the network layer and the parsers. Those go into the log, and the user reads `fallback`.
 */
export const errorText = (error: unknown, fallback: string = global.i18n.t('ui_request_failed')) => {
  const message = String((error as { message?: unknown } | null | undefined)?.message ?? error)
  if (/[\u4e00-\u9fff]/.test(message)) return message.replace(/^\w*Error: /, '')
  log.warn(error)
  return fallback
}

/** The same for a place that has a button to try again. */
export const loadErrorText = (error: unknown) => errorText(error, global.i18n.t('ui_load_failed')).replace(/[，,]请重试$/, '')

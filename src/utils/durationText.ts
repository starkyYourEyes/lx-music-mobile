import type { I18n } from '@/lang'

/** Hours and minutes in words, e.g. "3 小时 13 分钟". */
export function durationText(t: I18n['t'], seconds: number) {
  const total = Math.round(seconds / 60)
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (!hours) return t('duration_minutes', { minutes })
  return minutes ? t('duration_hours_minutes', { hours, minutes }) : t('duration_hours', { hours })
}

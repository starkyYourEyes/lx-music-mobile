import { importUserApi, prepareGitHubUserApiUpdate, testGitHubUserApiRepository } from '@/core/userApi'
import type { GitHubUserApiRepo } from '@/core/userApiSync/repos'
import type { I18n } from '@/lang'
import { readFile } from '@/utils/fs'
import { log } from '@/utils/log'
import { confirmDialog, toast } from '@/utils/tools'

export type RepositoryAction = 'test' | 'update'

const errorMessages = {
  GITHUB_RATE_LIMIT: 'phase1_github_rate_limit',
  GITHUB_FORBIDDEN: 'phase1_github_forbidden',
  GITHUB_NOT_FOUND: 'phase1_github_not_found',
  GITHUB_TIMEOUT: 'phase1_github_timeout',
  GITHUB_NETWORK_ERROR: 'phase1_github_network',
  GITHUB_SCRIPTS_NOT_FOUND: 'user_api_github_error_scripts',
} as const

interface RepositoryError {
  code?: keyof typeof errorMessages
  status?: number
  resetAt?: number
  message?: string
  path?: string
  failures?: RepositoryError[]
  existingSourcesRetained?: boolean
}

export const runRepositoryAction = async(repo: GitHubUserApiRepo, action: RepositoryAction, t: I18n['t']) => {
  let message: string
  try {
    if (action == 'test') {
      const { version, count } = await testGitHubUserApiRepository(repo.repository)
      message = t('user_api_github_test_success', { version, count })
    } else {
      const update = await prepareGitHubUserApiUpdate(repo.repository)
      const { localCount, remoteCount, version } = update
      const confirmed = await confirmDialog({
        message: t('user_api_github_import_confirm', { repo: repo.label, version, localCount, remoteCount }),
        confirmButtonText: t('user_api_btn_import'),
      })
      if (!confirmed) return
      const { imported, skipped } = await update.commit()
      message = t('user_api_github_import_success', { version, count: imported })
      if (skipped.length) message += '\n' + t('user_api_github_skipped_invalid_scripts', { count: skipped.length, paths: skipped.join('\n') })
    }
  } catch (err) {
    const error = err as RepositoryError
    const details = (error.failures ?? [error]).map(reason => {
      const key = (reason.code && errorMessages[reason.code]) ?? (reason.status == 504 ? 'phase1_github_timeout' : null)
      return [key && t(key), reason.message ?? String(reason),
        typeof reason.resetAt == 'number' && `${t('phase1_github_retry_at')}: ${new Date(reason.resetAt).toLocaleString()}`,
      ].filter(Boolean).join('\n')
    })
    message = [error.existingSourcesRetained && t('phase1_github_retained'), error.path, ...details].filter(Boolean).join('\n\n')
  }
  return t('user_api_github_repo_status', { repo: repo.label, message })
}


export const handleImportScript = async(script: string) => {
  await importUserApi(script).then(() => {
    toast(global.i18n.t('user_api_import_success_tip'))
  }).catch((error: any) => {
    log.error(error.stack)
    toast(global.i18n.t('user_api_import_failed_tip', { message: error.message }), 'long')
  })
}

export const handleImportLocalFile = (path: string) => {
  // toast(global.i18n.t('setting_backup_part_import_list_tip_unzip'))
  void readFile(path).then(async script => {
    if (script == null) throw new Error('Read file failed')
    void handleImportScript(script)
  }).catch((error: any) => {
    toast(global.i18n.t('user_api_import_failed_tip', { message: error.message }), 'long')
  })
}


const DESKTOP_REMOTE_SOURCE = 'desktop'
const { canonicalizeRemote } = require('./remote')
const MAX_USER_API_SCRIPT_LENGTH = 10 * 1024 * 1024

const normalizeApiInfoForSync = (api, script) => ({
  id: api.remoteId ?? api.id,
  name: api.name ?? '',
  description: api.description ?? '',
  author: api.author ?? '',
  homepage: api.homepage ?? '',
  version: api.version ?? '',
  allowShowUpdateAlert: api.allowShowUpdateAlert ?? true,
  ...(api.remote == null ? {} : { remote: canonicalizeRemote(api.remote) }),
  scriptEncoding: 'plain',
  script,
})

const validateUserApiSyncData = data => {
  if (!data || data.source != DESKTOP_REMOTE_SOURCE) throw new Error('Only desktop userApi sync data is supported')
  if (!Array.isArray(data.apis)) throw new Error('Invalid userApi sync data')
  if (typeof data.updatedAt != 'number' || !Number.isFinite(data.updatedAt)) throw new Error('Invalid userApi updatedAt')
  const apiIds = new Set()
  for (const api of data.apis) {
    if (!api || typeof api != 'object') throw new Error('Invalid userApi sync data')
    try { canonicalizeRemote(api.remote) } catch (error) { throw new Error(`${api.id}: ${error.message}`) }
    if (api.scriptEncoding != 'plain') throw new Error('Only plain userApi sync scripts are supported')
    if (typeof api.id != 'string' || !api.id) throw new Error('Invalid userApi id')
    if (apiIds.has(api.id)) throw new Error('Duplicate userApi id')
    apiIds.add(api.id)
    if (typeof api.script != 'string' || api.script.length > MAX_USER_API_SCRIPT_LENGTH) throw new Error('Invalid userApi script')
    for (const field of ['name', 'description', 'author', 'homepage', 'version']) {
      if (typeof api[field] != 'string') throw new Error(`Invalid userApi ${field}`)
    }
    if (api.allowShowUpdateAlert != null && typeof api.allowShowUpdateAlert != 'boolean') {
      throw new Error('Invalid userApi allowShowUpdateAlert')
    }
    if (!/^\/\*[\S|\s]+?\*\//.test(api.script)) throw new Error('Invalid custom source script')
  }
}

module.exports = {
  normalizeApiInfoForSync,
  validateUserApiSyncData,
}

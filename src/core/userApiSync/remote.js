const { getGitHubUserApiSourceGroup } = require('./repos')

const fields = ['provider', 'repository', 'version', 'group', 'path', 'blobSha', 'commitSha']
const canonicalizeRemote = value => {
  if (value == null) return undefined
  if (typeof value != 'object' || Array.isArray(value)) throw new Error('Invalid userApi remote metadata')
  const descriptors = Object.getOwnPropertyDescriptors(value)
  if (!fields.every(key => descriptors[key] && 'value' in descriptors[key] && typeof descriptors[key].value == 'string')) throw new Error('Invalid userApi remote metadata')
  const remote = Object.fromEntries(fields.map(key => [key, descriptors[key].value]))
  if (remote.provider != 'github' || !/^[0-9a-f]{40}$/i.test(remote.blobSha) || !/^[0-9a-f]{40}$/i.test(remote.commitSha)) {
    throw new Error('Invalid userApi remote metadata')
  }
  if (remote.group !== getGitHubUserApiSourceGroup(remote.repository, remote.version, remote.path)) {
    throw new Error('Invalid userApi remote group or path')
  }
  try { encodeURIComponent(remote.path); encodeURIComponent(remote.group) } catch { throw new Error('Invalid userApi remote Unicode') }
  return remote
}
module.exports = { canonicalizeRemote }

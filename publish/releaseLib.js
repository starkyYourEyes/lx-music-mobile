// Pure helpers for publish/release.js. Kept free of side effects so they can be unit tested.

const REPO = 'starkyYourEyes/lx-music-mobile'
// Certificate of the release keystore; phones that installed an earlier build only accept this signer.
const EXPECTED_CERT_SHA256 = '7eb490da17106734701587f44631e5ccbbc37dd2d9ced02614d002d69850d020'
const ABIS = ['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86', 'universal']
const UPSTREAM_WORKFLOW_PATHS = [
  '.github/workflows/release.yml',
  '.github/workflows/beta-pack.yml',
  '.github/workflows/publish-version-info.yml',
]
const ALLOWED_DIRTY = ['publish/changeLog.md']
const VERSION_RXP = /^\d+\.\d+\.\d+$/

// `npm run release 2.0.1 --dry-run` (without `--`) hands --dry-run to npm itself, which
// drops it from argv and sets npm_config_dry_run; honour it so that slip never publishes.
const parseReleaseArgs = (argv, env = {}) => {
  const result = { version: null, resume: false, dryRun: env.npm_config_dry_run == 'true' }
  for (const arg of argv) {
    if (arg == '--resume') result.resume = true
    else if (arg == '--dry-run') result.dryRun = true
    else if (arg.startsWith('-')) throw new Error(`unknown option: ${arg}`)
    else if (result.version != null) throw new Error(`unexpected argument: ${arg}`)
    else result.version = arg
  }
  if (result.version == null) throw new Error('usage: npm run release -- <x.y.z> [--dry-run] [--resume]')
  if (!VERSION_RXP.test(result.version)) throw new Error(`version must look like 2.0.1, got "${result.version}"`)
  if (result.resume && result.dryRun) throw new Error('--resume and --dry-run cannot be combined')
  return result
}

const isNewerVersion = (next, current) => {
  const a = next.split('.').map(Number)
  const b = current.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    if (a[i] != b[i]) return a[i] > b[i]
  }
  return false
}

// The app shows plain text: drop heading markers but keep each heading on its own line.
const normalizeNotes = markdown => markdown.replace(/^#{1,6} /gm, '').trim()

const notesProblem = (notesMarkdown, lastDesc) => {
  const notes = normalizeNotes(notesMarkdown)
  if (!notes) return 'empty'
  if (notes == lastDesc) return 'unchanged'
  return null
}

const bumpFiles = ({ pkg, versionJson, changelog, notesMarkdown, version, date }) => {
  const history = versionJson.desc
    ? [{ version: versionJson.version, desc: versionJson.desc }, ...versionJson.history]
    : [...versionJson.history]
  const entry = `## ${version} - ${date}\n\n${notesMarkdown.trim()}\n`
  const headingIndex = changelog.indexOf('\n## ')
  const nextChangelog = headingIndex < 0
    ? `${changelog.replace(/\n*$/, '')}\n\n${entry}`
    : `${changelog.slice(0, headingIndex + 1)}${entry}\n${changelog.slice(headingIndex + 1)}`
  return {
    pkg: { ...pkg, version, versionCode: pkg.versionCode + 1 },
    versionJson: { ...versionJson, version, desc: normalizeNotes(notesMarkdown), history },
    changelog: nextChangelog,
  }
}

const buildVersionAsset = (versionJson, sizes) => ({ ...versionJson, sizes })

const apkNames = version => ABIS.map(abi => `lx-music-mobile-v${version}-${abi}.apk`)

const parseCertDigests = output => [...output.matchAll(/certificate SHA-256 digest: ([0-9a-fA-F]+)/g)].map(match => match[1].toLowerCase())

const dirtyFilesBlockingRelease = porcelain => porcelain
  .split('\n')
  .filter(line => line.trim())
  .map(line => line.slice(3))
  .filter(path => !ALLOWED_DIRTY.includes(path))

module.exports = {
  REPO,
  EXPECTED_CERT_SHA256,
  ABIS,
  UPSTREAM_WORKFLOW_PATHS,
  ALLOWED_DIRTY,
  parseReleaseArgs,
  isNewerVersion,
  normalizeNotes,
  notesProblem,
  bumpFiles,
  buildVersionAsset,
  apkNames,
  parseCertDigests,
  dirtyFilesBlockingRelease,
}

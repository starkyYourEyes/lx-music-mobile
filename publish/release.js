// One-command release: npm run release -- <x.y.z> [--dry-run] [--resume]
// Builds and signs the APKs on this machine and publishes them to GitHub Releases.
// It never pushes commits, branches or tags: the GitHub tag is created on the
// already public master commit, and the real release commit is tagged local/v<x.y.z>.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const lib = require('./releaseLib')

const ROOT = path.join(__dirname, '..')
const ANDROID_DIR = path.join(ROOT, 'android')
const APK_DIR = path.join(ANDROID_DIR, 'app/build/outputs/apk/release')
const VERSION_ASSET = path.join(APK_DIR, 'version.json')
const BUMPED_FILES = ['package.json', 'publish/version.json', 'CHANGELOG.md']

class ReleaseError extends Error {}
const fail = message => { throw new ReleaseError(message) }
const step = message => { console.log(`\n▶ ${message}`) }

const run = (command, args, options = {}) => execFileSync(command, args, {
  cwd: ROOT,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
  ...options,
})
const runVisible = (command, args, options = {}) => { execFileSync(command, args, { cwd: ROOT, stdio: 'inherit', ...options }) }
const tryRun = (command, args) => {
  try {
    return { ok: true, out: run(command, args).trim() }
  } catch (error) {
    return { ok: false, err: `${error.stderr ?? ''}${error.message}` }
  }
}
const gh = args => run('gh', args).trim()

const readText = file => fs.readFileSync(path.join(ROOT, file), 'utf8')
const readJson = file => JSON.parse(readText(file))
const writeJson = (file, data) => { fs.writeFileSync(path.join(ROOT, file), `${JSON.stringify(data, null, 2)}\n`) }

const localDate = () => {
  const now = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const remoteTagExists = tag => {
  const result = tryRun('gh', ['api', `repos/${lib.REPO}/git/ref/tags/${tag}`])
  if (result.ok) return true
  if (/HTTP 404|Not Found/i.test(result.err)) return false
  fail(`could not check the GitHub tag ${tag}: ${result.err}`)
}

const findRelease = tag => {
  const result = tryRun('gh', ['release', 'view', tag, '--repo', lib.REPO, '--json', 'isDraft,assets', '--jq', '{isDraft: .isDraft, assets: [.assets[].name]}'])
  if (result.ok) return JSON.parse(result.out)
  if (/not found/i.test(result.err)) return null
  fail(`could not check the GitHub release ${tag}: ${result.err}`)
}

const checkUpstreamWorkflowsDisabled = () => {
  const states = new Map(gh(['api', `repos/${lib.REPO}/actions/workflows`, '--jq', '.workflows[] | [.path, .state] | @tsv'])
    .split('\n').filter(Boolean).map(line => line.split('\t')))
  const active = lib.UPSTREAM_WORKFLOW_PATHS.filter(file => states.has(file) && states.get(file) != 'disabled_manually')
  if (active.length) fail(`disable these upstream GitHub workflows first (gh workflow disable): ${active.join(', ')}`)
}

const findApksigner = () => {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? path.join(os.homedir(), 'Android/Sdk')
  const buildTools = path.join(sdk, 'build-tools')
  const versions = fs.existsSync(buildTools) ? fs.readdirSync(buildTools) : []
  versions.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
  for (const version of versions) {
    const apksigner = path.join(buildTools, version, 'apksigner')
    if (fs.existsSync(apksigner)) return apksigner
  }
  fail(`apksigner not found under ${buildTools}`)
}

const verifySignatures = version => {
  const apksigner = findApksigner()
  for (const name of lib.apkNames(version)) {
    const file = path.join(APK_DIR, name)
    if (!fs.existsSync(file)) fail(`missing build output ${name}`)
    const digests = lib.parseCertDigests(run(apksigner, ['verify', '--print-certs', file]))
    if (!digests.length || digests.some(digest => digest != lib.EXPECTED_CERT_SHA256)) {
      fail(`${name} is not signed with the release key (got ${digests.join(', ') || 'no certificate'}); phones would refuse the update`)
    }
  }
}

const restoreBumpedFiles = () => { run('git', ['checkout', '--', ...BUMPED_FILES]) }

const gitIdentityArgs = () => {
  if (tryRun('git', ['config', 'user.name']).out) return []
  const [name, email] = run('git', ['log', '-1', '--format=%an%n%ae']).trim().split('\n')
  return ['-c', `user.name=${name}`, '-c', `user.email=${email}`]
}

const checkPreconditions = ({ version, resume }) => {
  const tag = `v${version}`
  const localTag = `local/${tag}`
  const dirty = lib.dirtyFilesBlockingRelease(run('git', ['status', '--porcelain']))
  if (dirty.length) fail(`commit or stash these first: ${dirty.join(', ')}`)

  const canPush = tryRun('gh', ['api', `repos/${lib.REPO}`, '--jq', '.permissions.push'])
  if (!canPush.ok || canPush.out != 'true') fail(`gh must be logged in with push access to ${lib.REPO}`)
  if (!fs.existsSync(path.join(ANDROID_DIR, 'keystore.properties'))) fail('android/keystore.properties is missing; cannot sign')

  if (remoteTagExists(tag)) fail(`GitHub already has the tag ${tag}`)
  const release = findRelease(tag)
  if (release && !release.isDraft) fail(`${tag} is already published`)
  if (release && !resume) fail(`a draft release ${tag} exists; rerun with --resume`)

  const pkg = readJson('package.json')
  const localTagCommit = tryRun('git', ['rev-parse', '-q', '--verify', `refs/tags/${localTag}^{commit}`])
  if (resume) {
    if (!localTagCommit.ok) fail(`nothing to resume: no local tag ${localTag}`)
    if (localTagCommit.out != run('git', ['rev-parse', 'HEAD']).trim()) fail(`check out ${localTag} before resuming`)
    if (pkg.version != version) fail(`package.json is ${pkg.version}, not ${version}`)
  } else {
    if (localTagCommit.ok) fail(`local tag ${localTag} already exists; use --resume`)
    if (!lib.isNewerVersion(version, pkg.version)) fail(`${version} is not newer than the current ${pkg.version}`)
    const problem = lib.notesProblem(readText('publish/changeLog.md'), readJson('publish/version.json').desc)
    if (problem == 'empty') fail('write this release\'s notes in publish/changeLog.md first')
    if (problem == 'unchanged') fail('publish/changeLog.md still holds the previous release\'s notes')
  }
  checkUpstreamWorkflowsDisabled()
  return release
}

const bumpAndBuild = ({ version, dryRun }) => {
  step('Updating version files')
  const bumped = lib.bumpFiles({
    pkg: readJson('package.json'),
    versionJson: readJson('publish/version.json'),
    changelog: readText('CHANGELOG.md'),
    notesMarkdown: readText('publish/changeLog.md'),
    version,
    date: localDate(),
  })
  writeJson('package.json', bumped.pkg)
  writeJson('publish/version.json', bumped.versionJson)
  fs.writeFileSync(path.join(ROOT, 'CHANGELOG.md'), bumped.changelog)
  try {
    step('Building release APKs')
    runVisible('./gradlew', [':app:createBundleReleaseJsAndAssets', '--rerun', 'assembleRelease'], { cwd: ANDROID_DIR })
    step('Verifying signatures')
    verifySignatures(version)
  } catch (error) {
    restoreBumpedFiles()
    throw error
  }
  if (dryRun) {
    restoreBumpedFiles()
    return
  }
  step('Committing the release locally')
  const tag = `v${version}`
  run('git', ['add', ...BUMPED_FILES, 'publish/changeLog.md'])
  run('git', [...gitIdentityArgs(), 'commit', '-m', `chore(release): ${tag}`])
  run('git', ['tag', `local/${tag}`])
}

const publish = (version, existingDraft) => {
  const tag = `v${version}`
  const apks = lib.apkNames(version).map(name => path.join(APK_DIR, name))
  const sizes = Object.fromEntries(lib.ABIS.map((abi, index) => [abi, fs.statSync(apks[index]).size]))
  fs.writeFileSync(VERSION_ASSET, `${JSON.stringify(lib.buildVersionAsset(readJson('publish/version.json'), sizes))}\n`)
  const assets = [...apks, VERSION_ASSET]
  if (existingDraft) {
    step(`Uploading assets to the draft ${tag}`)
    runVisible('gh', ['release', 'upload', tag, '--repo', lib.REPO, '--clobber', ...assets])
  } else {
    const target = gh(['api', `repos/${lib.REPO}/branches/master`, '--jq', '.commit.sha'])
    step(`Creating the draft ${tag} on master ${target.slice(0, 7)}`)
    runVisible('gh', ['release', 'create', tag, '--repo', lib.REPO, '--draft', '--target', target,
      '--title', tag, '--notes-file', path.join(ROOT, 'publish/changeLog.md'), ...assets])
  }
  step(`Publishing ${tag}`)
  runVisible('gh', ['release', 'edit', tag, '--repo', lib.REPO, '--draft=false'])
  const published = findRelease(tag)
  const expected = [...lib.apkNames(version), 'version.json']
  const missing = expected.filter(name => !published?.assets.includes(name))
  if (!published || published.isDraft || missing.length) fail(`${tag} did not publish cleanly; missing: ${missing.join(', ') || 'none'}`)
}

const main = () => {
  let args
  try {
    args = lib.parseReleaseArgs(process.argv.slice(2), process.env)
  } catch (error) {
    fail(error.message)
  }
  step('Checking preconditions')
  const existingDraft = checkPreconditions(args)
  if (args.resume) {
    step('Verifying signatures')
    verifySignatures(args.version)
  } else {
    bumpAndBuild(args)
    if (args.dryRun) {
      console.log(`\n✔ dry run ok: ${args.version} builds and is signed with the release key; nothing was committed or published`)
      return
    }
  }
  try {
    publish(args.version, existingDraft)
  } catch (error) {
    console.error(`\nThe release commit and local/v${args.version} are kept. Fix the problem, then run: npm run release -- ${args.version} --resume`)
    throw error
  }
  console.log(`\n✔ released v${args.version}: https://github.com/${lib.REPO}/releases/tag/v${args.version}`)
}

try {
  main()
} catch (error) {
  console.error(`\n✖ ${error instanceof ReleaseError ? error.message : error.stack ?? error}`)
  process.exitCode = 1
}

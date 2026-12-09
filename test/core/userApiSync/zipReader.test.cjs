const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { deflateRaw } = require('pako')
const crc32 = require('pako/lib/zlib/crc32.js')
const { readZipEntries } = require('../../../src/core/userApiSync/zipReader')
const { parseGitHubUserApiReleaseArchive } = require('../../../src/core/userApiSync/github')

const limits = { maxEntries: 4, maxEntryBytes: 16, maxTotalBytes: 24 }
const crc = bytes => crc32(0, bytes, bytes.length, 0) >>> 0
const buildZip = entries => {
  const locals = []
  const central = []
  let offset = 0
  for (const { path, data = '', method = 8, flags = 0x800, extra = Buffer.alloc(0), size, checksum } of entries) {
    const name = Buffer.from(path)
    const bytes = Buffer.from(data)
    const packed = method == 8 ? deflateRaw(bytes) : bytes
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(flags, 6)
    local.writeUInt16LE(method, 8)
    local.writeUInt32LE(checksum ?? crc(bytes), 14)
    local.writeUInt32LE(packed.length, 18)
    local.writeUInt32LE(size ?? bytes.length, 22)
    local.writeUInt16LE(name.length, 26)
    locals.push(local, name, packed)

    const header = Buffer.alloc(46)
    header.writeUInt32LE(0x02014b50, 0)
    header.writeUInt16LE(20, 4)
    local.copy(header, 6, 4, 28)
    header.writeUInt16LE(extra.length, 30)
    header.writeUInt32LE(offset, 42)
    central.push(header, name, extra)
    offset += local.length + name.length + packed.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}

const repo = 'guoyue2010/lxmusic-'
const version = 'V250101'
const commitSha = 'a'.repeat(40)
const parse = (bytes, overrides) => parseGitHubUserApiReleaseArchive(repo, {
  version, asset: { name: `${version}.zip`, size: bytes.length, sha256: null, ...overrides },
}, commitSha, bytes)

test('reads stored and deflated UTF-8 entries from a Uint8Array view', () => {
  const zip = buildZip([{ path: '推荐/' }, { path: '推荐/a.js', data: '中文' }, { path: 'b.js', data: 'stored', method: 0 }])
  const padded = Uint8Array.from([1, ...zip, 2])
  assert.deepEqual(readZipEntries(padded.subarray(1, -1), limits).map(({ path, data }) => [path, Buffer.from(data).toString()]), [
    ['推荐/a.js', '中文'], ['b.js', 'stored'],
  ])
})

test('reads GBK names and validated Unicode path extras without TextDecoder', () => {
  const raw = Buffer.from([0xd2, 0xf4, 0xd4, 0xb4, 46, 106, 115]) // 音源.js in GBK
  const name = Buffer.from('新版.js')
  const extra = Buffer.alloc(9 + name.length)
  extra.writeUInt16LE(0x7075, 0)
  extra.writeUInt16LE(extra.length - 4, 2)
  extra[4] = 1
  extra.writeUInt32LE(crc(raw), 5)
  name.copy(extra, 9)
  const zip = buildZip([{ path: raw, flags: 0 }, { path: raw, flags: 0, extra }])
  const decoder = global.TextDecoder
  const nodeBuffer = global.Buffer
  try {
    delete global.TextDecoder
    global.Buffer = require('buffer/').Buffer
    assert.deepEqual(readZipEntries(zip, limits).map(e => e.path), ['音源.js', '新版.js'])
  } finally {
    global.Buffer = nodeBuffer
    global.TextDecoder = decoder
  }
})

test('rejects traversal and oversized entries', () => {
  const ok = { path: 'A/ok.js', data: 'ok' }
  for (const path of ['../x.js', 'A/../x.js', '../ignored/', '/x.js', 'A\\x.js']) {
    const zip = buildZip([ok, { path }])
    assert.throws(() => readZipEntries(zip, limits), { code: 'ZIP_INVALID' })
    assert.throws(() => parse(zip), { code: 'GITHUB_BATCH_LIMIT' })
  }
  const oversized = buildZip([ok, { path: 'big.js', data: 'a'.repeat(17) }])
  assert.throws(() => readZipEntries(oversized, limits), /entry size/)
  assert.throws(() => readZipEntries(buildZip([ok, { path: 'dir/', size: 17 }]), limits), /entry size/)
  const tooMany = buildZip([ok, ok, ok, ok, ok])
  assert.throws(() => readZipEntries(tooMany, limits), /entry count/)
  const full = { ...ok, data: 'a'.repeat(16) }
  assert.throws(() => readZipEntries(buildZip([full, full]), limits), /total size/)
  assert.throws(() => readZipEntries(buildZip([{ ...full, size: 1 }]), limits), { code: 'ZIP_INVALID' })
  assert.throws(() => parse(buildZip([ok, { path: 'big.js', size: 9_000_001 }])), { code: 'GITHUB_BATCH_LIMIT' })
})

test('rejects encrypted entries, unsupported compression and bad checksums', () => {
  for (const fields of [{ flags: 1 }, { method: 12 }, { checksum: 0 }]) {
    assert.throws(() => readZipEntries(buildZip([{ path: 'a.js', data: 'ok', ...fields }]), limits), { code: 'ZIP_INVALID' })
  }
})

test('requires local and central headers to agree on the entry name and encryption', () => {
  const renamed = buildZip([{ path: 'a.js' }])
  renamed[30] = 'b'.charCodeAt(0)
  assert.throws(() => readZipEntries(renamed, limits), { code: 'ZIP_INVALID' })
  const encrypted = buildZip([{ path: 'a.js' }])
  encrypted.writeUInt16LE(0x801, 6)
  assert.throws(() => readZipEntries(encrypted, limits), { code: 'ZIP_INVALID' })
})

test('checks the declared central directory count and size', () => {
  const zip = buildZip([{ path: 'a.js' }, { path: 'b.js' }])
  const end = zip.length - 22
  const wrongCount = Buffer.from(zip)
  wrongCount.writeUInt16LE(1, end + 8)
  wrongCount.writeUInt16LE(1, end + 10)
  assert.throws(() => readZipEntries(wrongCount, limits), { code: 'ZIP_INVALID' })
  const wrongSize = Buffer.from(zip)
  wrongSize.writeUInt32LE(zip.readUInt32LE(end + 12) - 1, end + 12)
  assert.throws(() => readZipEntries(wrongSize, limits), { code: 'ZIP_INVALID' })

  // The optional central directory digital signature follows the last file record.
  const signature = Buffer.from([0x50, 0x4b, 0x05, 0x05, 1, 0, 42])
  const footer = Buffer.from(zip.subarray(end))
  footer.writeUInt32LE(footer.readUInt32LE(12) + signature.length, 12)
  const signed = Buffer.concat([zip.subarray(0, end), signature, footer])
  assert.deepEqual(readZipEntries(signed, limits).map(e => e.path), ['a.js', 'b.js'])
})

test('release archives return normalized snapshot paths and exact bytes keyed by Git blob SHA', () => {
  const data = Buffer.from([255, 0, 10])
  const hash = createHash('sha1').update('blob 3\0').update(data).digest('hex')
  const emptyHash = 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391'
  const zip = Uint8Array.from(buildZip([
    { path: `${version}/推荐/x.js`, data }, { path: 'empty.js' }, { path: 'notes.txt', data: 'notes' },
  ]))
  const { snapshot, scripts } = parse(zip, { sha256: createHash('sha256').update(zip).digest('hex') })
  assert.deepEqual(snapshot, { repository: repo, version, commitSha, files: [
    { path: `${version}/推荐/x.js`, size: 3, group: '推荐', blobSha: hash },
    { path: `${version}/empty.js`, size: 0, group: version, blobSha: emptyHash },
  ] })
  assert.deepEqual([...scripts.keys()], [hash, emptyHash])
  assert.deepEqual(Buffer.from(scripts.get(hash)), data)
  assert.deepEqual(Buffer.from(scripts.get(emptyHash)), Buffer.alloc(0))
})

test('rejects release archive size and digest mismatches before extraction', () => {
  const zip = buildZip([{ path: 'a.js', data: 'x' }])
  assert.throws(() => parse(zip, { size: zip.length + 1 }), { code: 'GITHUB_INVALID_RESPONSE', detail: `${version}.zip size` })
  assert.throws(() => parse(zip, { sha256: '0'.repeat(64) }), { code: 'GITHUB_INVALID_RESPONSE', detail: `${version}.zip digest` })
})

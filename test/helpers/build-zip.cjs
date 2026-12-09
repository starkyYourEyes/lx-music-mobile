const { deflateRaw } = require('pako')
const crc32 = require('pako/lib/zlib/crc32.js')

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
    local.writeUInt32LE(checksum ?? (crc32(0, bytes, bytes.length, 0) >>> 0), 14)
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

module.exports = buildZip

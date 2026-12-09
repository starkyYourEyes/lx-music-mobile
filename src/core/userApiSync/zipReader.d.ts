export function readZipEntries(
  bytes: Uint8Array,
  limits: { maxEntries: number, maxEntryBytes: number, maxTotalBytes: number },
): Array<{ path: string, data: Uint8Array }>

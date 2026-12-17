import { crc32, deflateRawSync } from 'node:zlib';

export type ArchiveEntry = { path: string; body: string | Uint8Array };

// ZIP32 with UTF-8 file names. Stream one attachment at a time, keeping only the directory in memory.
export async function* zip(entries: AsyncIterable<ArchiveEntry> | Iterable<ArchiveEntry>) {
  let offset = 0;
  const directory: Buffer[] = [];
  for await (const entry of entries) {
    if (directory.length >= 65535 || !/^[a-zA-Z0-9 _./-]+$/.test(entry.path) ||
        entry.path.startsWith('/') || entry.path.includes('..')) throw Error('Invalid archive path or entry count');
    const name = Buffer.from(entry.path);
    const raw = Buffer.from(entry.body);
    const compress = typeof entry.body === 'string';
    const body = compress ? deflateRawSync(raw) : raw;
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(0x800, 6);
    head.writeUInt16LE(compress ? 8 : 0, 8);
    head.writeUInt16LE(33, 12);
    head.writeUInt32LE(crc32(raw), 14);
    head.writeUInt32LE(body.length, 18);
    head.writeUInt32LE(raw.length, 22);
    head.writeUInt16LE(name.length, 26);
    const info = Buffer.alloc(46);
    info.writeUInt32LE(0x02014b50);
    info.writeUInt16LE(20, 4);
    head.copy(info, 6, 4, 30);
    info.writeUInt32LE(offset, 42);
    directory.push(Buffer.concat([info, name]));
    offset += head.length + name.length + body.length;
    if (offset > 0xffffffff) throw Error('Archive too large');
    yield head;
    yield name;
    yield body;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(directory.length, 8);
  end.writeUInt16LE(directory.length, 10);
  end.writeUInt32LE(directory.reduce((sum, item) => sum + item.length, 0), 12);
  end.writeUInt32LE(offset, 16);
  yield* directory;
  yield end;
}

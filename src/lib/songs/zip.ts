// Large zips, one file at a time. A backup can hold films, so it is neither built nor read
// in one piece. No file in it is larger than what the browser had room for before.
import { Zip, ZipDeflate, ZipPassThrough, inflateSync } from "fflate";

export type Bytes = Uint8Array<ArrayBuffer>;
/** Put files in with `add` and take the whole with `end`. */
export function zipper() {
  const parts: Blob[] = [];
  let wrong: unknown,
    total = 0,
    chunk: Bytes[] = [];
  const zip = new Zip((e, data) => {
    if (e) wrong = e;
    else chunk.push(data as Bytes), (total += data.length);
  });
  // A blob can lie on the disk, and what is in an array cannot.
  const lay = () => void (chunk.length && (parts.push(new Blob(chunk)), (chunk = [])));
  return {
    add(name: string, data: Uint8Array, plain = false) {
      const f = plain ? new ZipPassThrough(name) : new ZipDeflate(name, { level: 6 });
      zip.add(f);
      f.push(data, true);
      if (wrong) throw wrong;
      if (total > 3.9e9) throw Error("It would be larger than 3.9 GB, which one file cannot be. Choose fewer projects, or take a film away first.");
      lay();
    },
    end(): Blob {
      zip.end();
      if (wrong) throw wrong;
      lay();
      return new Blob(parts, { type: "application/zip" });
    },
  };
}
const damaged = () => Error("The file is damaged, or not all of it is here.");
/** What is in it, read from its end. Each file is only read when it is asked for. */
export async function unzipper(file: Blob): Promise<Map<string, { size: number; read: () => Promise<Bytes> }>> {
  const view = async (from: number, to: number) => new DataView(await file.slice(from, to).arrayBuffer()),
    tail = Math.max(0, file.size - 65557),
    end = await view(tail, file.size);
  let at = end.byteLength - 22;
  while (at >= 0 && end.getUint32(at, true) !== 0x06054b50) at--;
  if (at < 0) throw damaged();
  const many = end.getUint16(at + 10, true),
    long = end.getUint32(at + 12, true),
    from = end.getUint32(at + 16, true),
    list = await view(from, from + long),
    out = new Map<string, { size: number; read: () => Promise<Bytes> }>();
  if (from + long > file.size || list.byteLength !== long) throw damaged();
  let i = 0;
  for (let n = 0; n < many; n++) {
    if (i + 46 > long || list.getUint32(i, true) !== 0x02014b50) throw damaged();
    const method = list.getUint16(i + 10, true),
      packed = list.getUint32(i + 20, true),
      size = list.getUint32(i + 24, true),
      name = list.getUint16(i + 28, true),
      start = list.getUint32(i + 42, true),
      called = new TextDecoder().decode(new Uint8Array(list.buffer, i + 46, name));
    if (out.has(called) || (method !== 0 && method !== 8)) throw damaged();
    out.set(called, {
      size,
      async read() {
        const head = await view(start, start + 30);
        if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw damaged();
        const first = start + 30 + head.getUint16(26, true) + head.getUint16(28, true),
          raw = new Uint8Array(await file.slice(first, first + packed).arrayBuffer());
        if (raw.length !== packed) throw damaged();
        try {
          const data = method ? inflateSync(raw, { out: new Uint8Array(size) }) : raw;
          if (data.length !== size) throw damaged();
          return data as Bytes;
        } catch {
          throw damaged();
        }
      },
    });
    i += 46 + name + list.getUint16(i + 30, true) + list.getUint16(i + 32, true);
  }
  return out;
}

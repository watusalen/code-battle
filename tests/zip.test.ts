import { describe, expect, it } from 'vitest';
import { crc32, createZip } from '../src/workshop/zip';

/** Reads the archive back through its central directory, the way an unzip tool does. */
function readZip(zip: Uint8Array): { name: string; content: string; crcOk: boolean }[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const decoder = new TextDecoder();
  const end = zip.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true);
  let position = view.getUint32(end + 16, true);
  const found: { name: string; content: string; crcOk: boolean }[] = [];

  for (let index = 0; index < count; index++) {
    expect(view.getUint32(position, true)).toBe(0x02014b50);
    const crc = view.getUint32(position + 16, true);
    const size = view.getUint32(position + 24, true);
    const nameLength = view.getUint16(position + 28, true);
    const localOffset = view.getUint32(position + 42, true);
    const name = decoder.decode(zip.subarray(position + 46, position + 46 + nameLength));

    expect(view.getUint32(localOffset, true)).toBe(0x04034b50);
    const dataStart = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
    const data = zip.subarray(dataStart, dataStart + size);
    found.push({ name, content: decoder.decode(data), crcOk: crc32(data) === crc });
    position += 46 + nameLength;
  }
  return found;
}

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('stores every entry with its name (accents included), contents and checksum', () => {
    const entries = [
      { name: 'Caçador.ts', content: 'class Cacador extends Robot {}\n' },
      { name: 'Outro.ts', content: 'x'.repeat(5000) },
    ];

    expect(readZip(createZip(entries))).toEqual(entries.map((entry) => ({ ...entry, crcOk: true })));
  });

  it('writes a valid empty archive', () => {
    expect(createZip([]).length).toBe(22);
  });
});

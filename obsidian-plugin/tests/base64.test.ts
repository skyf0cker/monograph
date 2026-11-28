import { describe, expect, it } from 'vitest';
import { arrayBufferToBase64, uint8ArrayToBase64 } from '../src/base64';

describe('pure-JS base64 encoder', () => {
  it('matches Node Buffer base64 output across padding lengths', () => {
    const samples = [
      new Uint8Array([]),
      new Uint8Array([0x61]), // "a" -> ==
      new Uint8Array([0x61, 0x62]), // "ab" -> =
      new Uint8Array([0x61, 0x62, 0x63]), // "abc" -> no padding
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0x00]),
    ];

    for (const sample of samples) {
      expect(uint8ArrayToBase64(sample)).toBe(
        Buffer.from(sample).toString('base64')
      );
    }
  });

  it('encodes ArrayBuffer payloads identically', () => {
    const raw = new TextEncoder().encode('Monograph — 瑞士纸白 & 冰川蓝');
    expect(arrayBufferToBase64(raw.buffer)).toBe(
      Buffer.from(raw).toString('base64')
    );
  });
});

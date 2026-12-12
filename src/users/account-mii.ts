export interface PlayableMii {
  studio: string;
  parts: number[];
}

export interface AccountMii {
  editorData: string;
  avatar: PlayableMii;
  portrait?: string;
}

/** Solo miniaturas PNG de hasta 128 x 128, compatibles con el límite JSON de Express. */
export function parseMiiPortrait(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 90_000) return null;
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return null;
  const bytes = Buffer.from(match[1], 'base64');
  if (bytes.length < 45 || bytes.toString('base64') !== match[1]
    || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a'
    || bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii', 12, 16) !== 'IHDR'
    || bytes.subarray(-12).toString('hex') !== '0000000049454e44ae426082') return null;
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  return width > 0 && width <= 128 && height > 0 && height <= 128 ? value : null;
}

export function isPlayableMii(value: unknown): value is PlayableMii {
  const avatar = value as Partial<PlayableMii> | null;
  return typeof avatar?.studio === 'string' && /^[a-f0-9]{92}$/i.test(avatar.studio)
    && Array.isArray(avatar.parts) && avatar.parts.length === 9
    && avatar.parts.every(part => Number.isInteger(part) && part >= -1 && part <= 255);
}

export function parseAccountMii(value: unknown): AccountMii | null {
  const mii = value as Partial<AccountMii> | null;
  if (typeof mii?.editorData !== 'string' || mii.editorData.length !== 168
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(mii.editorData) || !isPlayableMii(mii.avatar)) return null;

  const data = Buffer.from(mii.editorData, 'base64');
  if (data[0] !== 4 || data.length !== 126 || data.toString('base64') !== mii.editorData) return null;

  const portrait = parseMiiPortrait(mii.portrait);
  if (mii.portrait !== undefined && !portrait) return null;
  return {
    editorData: mii.editorData,
    avatar: { studio: mii.avatar.studio, parts: mii.avatar.parts },
    ...(portrait ? { portrait } : {}),
  };
}

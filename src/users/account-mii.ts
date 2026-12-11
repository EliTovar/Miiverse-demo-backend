export interface PlayableMii {
  studio: string;
  parts: number[];
}

export interface AccountMii {
  editorData: string;
  avatar: PlayableMii;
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

  return { editorData: mii.editorData, avatar: { studio: mii.avatar.studio, parts: mii.avatar.parts } };
}

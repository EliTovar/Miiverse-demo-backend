/*
 * Apariencia del Mii por piezas (editor "Mi Mii" de producción).
 *
 * Es el mismo objeto que arma el frontend en `mii-appearance.ts`: ids de
 * piezas, colores y controles de posición. El backend no conoce el catálogo de
 * piezas (vive en el frontend junto a los modelos), así que solo valida la
 * forma y los límites; el frontend vuelve a comprobar cada id al cargarlo.
 */

const COLOR_KEYS = [
  'skin',
  'hair',
  'eyes',
  'mouth',
  'glasses',
  'favorite',
  'bottoms',
  'shoes',
] as const;
const PART_KEYS = [
  'head',
  'hair',
  'eyebrows',
  'eyes',
  'nose',
  'mouth',
  'top',
  'bottoms',
  'shoes',
] as const;
const OPTIONAL_PART_KEYS = ['mustache', 'beard', 'glasses'] as const;

/** Controles de posición por pieza (igual que `ADJUSTABLE` en el frontend). */
const ADJUSTABLE: Record<string, readonly string[]> = {
  eyebrows: ['y', 'spacing', 'rotate', 'scale', 'stretch'],
  eyes: ['y', 'spacing', 'rotate', 'scale', 'stretch'],
  nose: ['y', 'scale'],
  mouth: ['y', 'scale', 'stretch'],
  mustache: ['y', 'scale'],
  mole: ['y', 'x', 'scale'],
  glasses: ['y', 'scale'],
};

const PART_ID = /^[a-z0-9-]{1,32}$/;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

type ColorKey = (typeof COLOR_KEYS)[number];
type PartKey = (typeof PART_KEYS)[number];
type OptionalPartKey = (typeof OPTIONAL_PART_KEYS)[number];

export type MiiAppearance = Record<PartKey, string> &
  Record<OptionalPartKey, string | null> & {
    hairFlip: boolean;
    mole: boolean;
    height: number;
    weight: number;
    colors: Record<ColorKey, string>;
    adjust: Record<string, Record<string, number>>;
  };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUnit(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 1;
}

function parseAdjust(value: unknown): MiiAppearance['adjust'] | null {
  if (!isRecord(value)) return null;
  const adjust: MiiAppearance['adjust'] = {};
  for (const [part, sliders] of Object.entries(value)) {
    const allowed = ADJUSTABLE[part];
    if (!allowed || !isRecord(sliders)) return null;
    for (const [slider, amount] of Object.entries(sliders)) {
      if (!allowed.includes(slider) || !isUnit(amount)) return null;
      adjust[part] = { ...adjust[part], [slider]: amount };
    }
  }
  return adjust;
}

/**
 * Devuelve una copia limpia (solo los campos conocidos) o `null` si algún
 * campo falta o no es válido.
 */
export function parseMiiAppearance(value: unknown): MiiAppearance | null {
  if (!isRecord(value) || !isRecord(value.colors)) return null;

  for (const key of PART_KEYS) {
    if (typeof value[key] !== 'string' || !PART_ID.test(value[key]))
      return null;
  }
  for (const key of OPTIONAL_PART_KEYS) {
    const part = value[key];
    if (part !== null && (typeof part !== 'string' || !PART_ID.test(part)))
      return null;
  }
  const colors = value.colors;
  for (const key of COLOR_KEYS) {
    if (typeof colors[key] !== 'string' || !HEX_COLOR.test(colors[key]))
      return null;
  }
  if (typeof value.hairFlip !== 'boolean' || typeof value.mole !== 'boolean')
    return null;
  if (!isUnit(value.height) || !isUnit(value.weight)) return null;

  const adjust = parseAdjust(value.adjust);
  if (!adjust) return null;

  // Ya está validado: se copian solo los campos conocidos (se descarta cualquier extra).
  const str = (key: string) => value[key] as string;
  const optional = (key: string) => value[key] as string | null;
  return {
    head: str('head'),
    hair: str('hair'),
    hairFlip: value.hairFlip,
    eyebrows: str('eyebrows'),
    eyes: str('eyes'),
    nose: str('nose'),
    mouth: str('mouth'),
    mustache: optional('mustache'),
    beard: optional('beard'),
    mole: value.mole,
    glasses: optional('glasses'),
    height: value.height,
    weight: value.weight,
    top: str('top'),
    bottoms: str('bottoms'),
    shoes: str('shoes'),
    colors: Object.fromEntries(
      COLOR_KEYS.map((key) => [key, colors[key]]),
    ) as Record<ColorKey, string>,
    adjust,
  };
}

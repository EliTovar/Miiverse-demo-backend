import { parseMiiAppearance } from './mii-appearance';

/** Apariencia válida, igual a la que manda el editor "Mi Mii". */
function validAppearance() {
  return {
    head: 'head-00',
    hair: 'hair-026',
    hairFlip: false,
    eyebrows: '04',
    eyes: '004',
    nose: 'nose-01',
    mouth: '049',
    mustache: null,
    beard: 'beard-02',
    mole: true,
    glasses: null,
    height: 0.5,
    weight: 1,
    top: 'tshirt-long',
    bottoms: 'pants-long',
    shoes: 'sneaker',
    colors: {
      skin: '#fbdcbc',
      hair: '#5a3420',
      eyes: '#1c1c1c',
      mouth: '#e9b49c',
      glasses: '#303030',
      favorite: '#d93a2e',
      bottoms: '#5a5f6a',
      shoes: '#5a5f6a',
    },
    adjust: { nose: { scale: 0.85 }, eyes: { y: 0, spacing: 1 } },
  };
}

describe('parseMiiAppearance', () => {
  it('acepta una apariencia válida y descarta los campos desconocidos', () => {
    const appearance = validAppearance();
    expect(
      parseMiiAppearance({
        ...appearance,
        userId: 99,
        colors: { ...appearance.colors, extra: '#000000' },
      }),
    ).toEqual(appearance);
  });

  it.each([
    ['un id de pieza con caracteres raros', { hair: '<script>' }],
    ['una pieza obligatoria en null', { head: null }],
    [
      'un color que no es hexadecimal',
      { colors: { ...validAppearance().colors, skin: 'red' } },
    ],
    ['una altura fuera de 0..1', { height: 2 }],
    [
      'un control de posición que no existe',
      { adjust: { nose: { rotate: 0.5 } } },
    ],
    ['una pieza ajustable que no existe', { adjust: { head: { y: 0.5 } } }],
    ['hairFlip que no es booleano', { hairFlip: 'yes' }],
  ])('rechaza %s', (_case, change) => {
    expect(parseMiiAppearance({ ...validAppearance(), ...change })).toBeNull();
  });

  it('rechaza valores que no son objetos', () => {
    expect(parseMiiAppearance(null)).toBeNull();
    expect(parseMiiAppearance('mii')).toBeNull();
    expect(parseMiiAppearance([])).toBeNull();
  });
});

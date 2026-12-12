import { parseAccountMii, parseMiiPortrait } from './account-mii';

const portrait = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2WQAAAAASUVORK5CYII=';
const data = Buffer.alloc(126);
data[0] = 4;
const mii = {
  editorData: data.toString('base64'),
  avatar: { studio: '00'.repeat(46), parts: Array(9).fill(-1) },
};

describe('Retrato del Mii', () => {
  it('acepta un PNG válido y lo guarda junto a los rasgos', () => {
    expect(parseAccountMii({ ...mii, portrait })).toEqual({ ...mii, portrait });
  });

  it('sigue aceptando cuentas de la versión anterior', () => {
    expect(parseAccountMii(mii)).toEqual(mii);
  });

  it.each(['https://example.com/portrait.png', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png;base64,YQ==', 'a'.repeat(90_001)])(
    'rechaza datos no válidos o demasiado grandes',
    (invalid) => {
      expect(parseMiiPortrait(invalid)).toBeNull();
      expect(parseAccountMii({ ...mii, portrait: invalid })).toBeNull();
    },
  );

  it('rechaza dimensiones superiores al límite', () => {
    const bytes = Buffer.from(portrait.split(',')[1], 'base64');
    bytes.writeUInt32BE(129, 16);
    expect(parseMiiPortrait('data:image/png;base64,' + bytes.toString('base64'))).toBeNull();
  });
});

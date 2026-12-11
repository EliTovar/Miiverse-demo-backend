import { allowedOrigins, checkOrigin } from './cors';

describe('cors', () => {
  const original = process.env.FRONTEND_URL;
  afterEach(() => {
    process.env.FRONTEND_URL = original;
  });

  it('sin FRONTEND_URL acepta cualquier origen (desarrollo)', () => {
    delete process.env.FRONTEND_URL;
    expect(allowedOrigins()).toBe(true);
  });

  it('lee varios orígenes separados por comas y quita la barra final', () => {
    process.env.FRONTEND_URL = 'https://eli.github.io/, http://localhost:4200';
    expect(allowedOrigins()).toEqual([
      'https://eli.github.io',
      'http://localhost:4200',
    ]);
  });

  it('Socket.IO rechaza un origen que no está en la lista', () => {
    process.env.FRONTEND_URL = 'https://eli.github.io';
    const callback = jest.fn();
    checkOrigin('https://otro.com', callback);
    checkOrigin('https://eli.github.io', callback);
    expect(callback.mock.calls).toEqual([
      [null, false],
      [null, true],
    ]);
  });
});

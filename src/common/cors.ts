/*
 * Orígenes (dominios) que pueden llamar al backend desde el navegador.
 *
 * En producción, FRONTEND_URL lista las direcciones del frontend separadas por
 * comas, por ejemplo `https://usuario.github.io`. Va sin ruta: el navegador
 * manda solo el origen (protocolo + dominio + puerto).
 * Sin FRONTEND_URL (desarrollo local) se acepta cualquier origen, como antes,
 * para poder entrar desde otro equipo de la red.
 */
export function allowedOrigins(): string[] | true {
  const list = (process.env.FRONTEND_URL ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return list.length ? list : true;
}

/**
 * Comprobación para Socket.IO. Se evalúa en cada conexión (y no al importar el
 * módulo) para leer FRONTEND_URL después de que se haya cargado el .env.
 */
export function checkOrigin(
  origin: string | undefined,
  callback: (error: Error | null, allow?: boolean) => void,
): void {
  const allowed = allowedOrigins();
  callback(null, allowed === true || !origin || allowed.includes(origin));
}

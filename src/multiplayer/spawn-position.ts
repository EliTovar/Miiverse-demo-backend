export interface SpawnPosition { x: number; y: number; z: number }

/** Conserva la posición guardada salvo si otro Mii ocupa ese espacio. */
export function chooseSpawnPosition(saved: Partial<SpawnPosition>, occupied: SpawnPosition[]): SpawnPosition {
  const clamp = (value: number | undefined) => Number.isFinite(value) ? Math.max(-40, Math.min(40, value!)) : 0;
  const origin = { x: clamp(saved.x), y: 0, z: clamp(saved.z) };
  const free = (pos: SpawnPosition) => occupied.every(other => Math.hypot(pos.x - other.x, pos.z - other.z) >= 6);
  if (free(origin)) return origin;
  for (let radius = 8; radius <= 80; radius += 8) {
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const pos = { x: clamp(origin.x + Math.cos(angle) * radius), y: 0, z: clamp(origin.z + Math.sin(angle) * radius) };
      if (free(pos)) return pos;
    }
  }
  return origin;
}

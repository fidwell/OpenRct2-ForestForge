export function clamp(value: number, min: number = 0, max: number = 1): number {
  return value < min ? min : value > max ? max : value;
}

export function randomFloat(): number {
  const resolution = 65536;
  return context.getRandom(0, resolution) / (resolution + 1);
}

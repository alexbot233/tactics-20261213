// Screenshot/shot-mode helpers.
// The main entry reads ?shot=title|play|end and configures a deterministic scene.
// This module remains as a small utility for naming supported shot modes.

export const SHOT_MODES = ['title', 'play', 'end', 'win', 'lose', 'start'];

export function normalizeShot(name) {
  if (!name) return null;
  const n = String(name).toLowerCase();
  return SHOT_MODES.includes(n) ? n : null;
}

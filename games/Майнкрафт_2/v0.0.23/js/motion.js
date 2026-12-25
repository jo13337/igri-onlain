// ========= КОНФИГ ТОЛЧКА (ритуал Fire & Ice) =========
// Управляет движением рук игрока при нажатии Space в фазе "thrusting".
// Значения в метрах и секундах — меняй здесь, чтобы настроить траекторию.
export const THRUST_CONFIG = {
  // Траектория: диагональ вверх-вперёд
  forwardDist: 0.16,   // насколько руки уходят вперёд (по Z, отрицательное — вперёд)
  upwardDist:  0.16,   // насколько руки поднимаются вверх (по Y)
  sideDist:    0.0,    // боковое смещение (X), 0 — строго по центру

  // Тайминги одного толчка
  duration:   0.40,    // общая длительность, сек (совпадает с cooldown NPC)
  riseFrac:   0.42,    // доля времени на разгон вперёд (0..1)
  fallFrac:   0.50,    // доля времени, после которой начинается возврат (0..1)

  // Скорость возврата рук в исходное положение (damping)
  returnLambda: 16,
};

// Сглаженная ступенька: 0→1, производные на концах = 0.
function smoothstep01(t) {
  t = Math.max(0, Math.min(1, t));
  return t*t*t*(t*(t*6-15)+10);
}

// Колокол толчка: 0 → 1 (за riseFrac) → плато → 0 (после fallFrac).
export function thrustBell(p) {
  p = Math.max(0, Math.min(1, p));
  const { riseFrac, fallFrac } = THRUST_CONFIG;
  if (p < riseFrac) return smoothstep01(p / riseFrac);
  if (p > fallFrac) return smoothstep01((1 - p) / (1 - fallFrac));
  return 1;
}

// Запаздывание задаётся долей цикла. Даже с задержкой поза возвращается в ноль к концу.
export function reaction(timer, delay = 0) {
  if (timer <= 0) return 0;
  const phase = 1 - timer / THRUST_CONFIG.duration;
  return thrustBell((phase - delay) / (1 - delay));
}

/**
 * Движок:
 * Моделирование движения точечного заряда q2 в поле неподвижного заряда q1 (в начале координат).
 *
 * Всё считается в СИ, методом Рунге — Кутты 4-го порядка, в арифметике произвольной
 * точности (decimal.js). Наружу отдаются обычные number, готовые к JSON-сериализации.
 *
 * Входные данные приходят уже проверенными zod-схемой (в controller) и с подставленными
 * значениями по умолчанию. Здесь zod не используется: только `import type`.
 * Core дополнительно проверяет физику (r = 0, minDistance) и страхуется от прямых вызовов.
 */

import Decimal from 'decimal.js';
import type { CalculateInput } from './schemas/calculate.schema';

/* ============================== ТИПЫ =============================== */

export interface TrajectoryPoint {
  time: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  energy: number;
  kineticEnergy: number;
  potentialEnergy: number;
}

export type SimulationStatus =
  | 'completed' // дошли до Duration
  | 'min_distance_reached' // подошли ближе minDistance, расчёт остановлен
  | 'max_steps_reached'; // исчерпан лимит шагов

export interface SimulationSuccess {
  success: true;
  points: TrajectoryPoint[];
  initialEnergy: number;
  // Максимальная относительная погрешность энергии (доля, не %: 1e-5 = 0.001 %).
  maxRelativeEnergyError: number;
  // Базовый шаг dt = tc / N, с.
  timeStep: number;
  // tc, с. null, если q1*q2 = 0 (характерного времени нет).
  characteristicTime: number | null;
  // T = 2*pi*tc, с. null, если q1*q2 = 0.
  characteristicPeriod: number | null;
  steps: number;
  reachedTime: number;
  status: SimulationStatus;
  message: string;
}

export type SimulationErrorCode =
  | 'INVALID_PARAMETERS'
  | 'SINGULARITY' // r = 0
  | 'MIN_DISTANCE_TOO_LARGE'
  | 'NUMERIC_FAILURE';

// Формат ошибки соответствует api.md: { success: false, error: "<текст для UI>" }.
export interface SimulationFailure {
  success: false;
  error: string;
  code: SimulationErrorCode;
  issues?: string[] | undefined;
}

export type SimulationResult = SimulationSuccess | SimulationFailure;

export interface StepRefinementReport {
  baseSteps: number;
  refinedSteps: number;
  baseMaxRelativeEnergyError: number;
  refinedMaxRelativeEnergyError: number;
  // Расстояние между конечными точками (м) при обычном и уменьшенном шаге.
  finalPositionDifference: number;
}

/* ============================ КОНСТАНТЫ ============================ */

// Постоянная Кулона k = 1/(4*pi*eps0), Н·м²/Кл² (CODATA 2018).
export const COULOMB_CONSTANT = '8.9875517923e9';

const HELPER_PRECISION = 30;
const DEFAULT_MIN_DISTANCE_FRACTION = 1e-3;
const MAX_OUTPUT_POINTS = 2000;

/* ============================ ФИЗИКА ============================== */

interface S {
  x: Decimal;
  y: Decimal;
  vx: Decimal;
  vy: Decimal;
}

interface Ctx {
  D: Decimal.Constructor;
  m: Decimal;
  kqq: Decimal;
}

// Правая часть системы: (x', y', vx', vy') = (vx, vy, ax, ay).
function derivatives(c: Ctx, s: S): S {
  const r2 = s.x.mul(s.x).plus(s.y.mul(s.y));
  const r3 = r2.mul(r2.sqrt());
  const f = c.kqq.div(c.m.mul(r3)); // kqq = 0 -> f = 0 -> равномерное движение
  return { x: s.vx, y: s.vy, vx: f.mul(s.x), vy: f.mul(s.y) };
}

// Ускорение (ax, ay) в точке (x, y) для проверок и UI.
export function coulombAcceleration(
  mass: number,
  q1: number,
  q2: number,
  x: number,
  y: number,
  precision = HELPER_PRECISION,
): { ax: number; ay: number } {
  const D = Decimal.clone({ precision });
  if (!(mass > 0)) throw new Error('Масса должна быть положительной');
  if (x === 0 && y === 0) throw new Error('r = 0: сингулярность модели');
  const c: Ctx = {
    D,
    m: new D(mass),
    kqq: new D(COULOMB_CONSTANT).mul(new D(q1)).mul(new D(q2)),
  };
  const d = derivatives(c, { x: new D(x), y: new D(y), vx: new D(0), vy: new D(0) });
  return { ax: d.vx.toNumber(), ay: d.vy.toNumber() };
}

function energy(c: Ctx, s: S): Decimal {
  const v2 = s.vx.mul(s.vx).plus(s.vy.mul(s.vy));
  const r = s.x.mul(s.x).plus(s.y.mul(s.y)).sqrt();
  return c.m.mul(v2).div(2).plus(c.kqq.div(r));
}

/* ============================== RK4 =============================== */

function axpy(s: S, k: S, a: Decimal): S {
  return {
    x: s.x.plus(k.x.mul(a)),
    y: s.y.plus(k.y.mul(a)),
    vx: s.vx.plus(k.vx.mul(a)),
    vy: s.vy.plus(k.vy.mul(a)),
  };
}

function rk4Step(c: Ctx, s: S, h: Decimal): S {
  const half = h.div(2);
  const k1 = derivatives(c, s);
  const k2 = derivatives(c, axpy(s, k1, half));
  const k3 = derivatives(c, axpy(s, k2, half));
  const k4 = derivatives(c, axpy(s, k3, h));
  const h6 = h.div(6);
  const two = new c.D(2);
  return {
    x: s.x.plus(h6.mul(k1.x.plus(two.mul(k2.x)).plus(two.mul(k3.x)).plus(k4.x))),
    y: s.y.plus(h6.mul(k1.y.plus(two.mul(k2.y)).plus(two.mul(k3.y)).plus(k4.y))),
    vx: s.vx.plus(h6.mul(k1.vx.plus(two.mul(k2.vx)).plus(two.mul(k3.vx)).plus(k4.vx))),
    vy: s.vy.plus(h6.mul(k1.vy.plus(two.mul(k2.vy)).plus(two.mul(k3.vy)).plus(k4.vy))),
  };
}

// Публичный одношаговый RK4 в number — для модульных тестов (п. 7 ТЗ).
export function rk4StepNumeric(
  params: { mass: number; q1: number; q2: number },
  state: { x: number; y: number; vx: number; vy: number },
  dt: number,
  precision = HELPER_PRECISION,
): { x: number; y: number; vx: number; vy: number } {
  const D = Decimal.clone({ precision });
  const c: Ctx = {
    D,
    m: new D(params.mass),
    kqq: new D(COULOMB_CONSTANT).mul(new D(params.q1)).mul(new D(params.q2)),
  };
  const r = rk4Step(c, { x: new D(state.x), y: new D(state.y), vx: new D(state.vx), vy: new D(state.vy) }, new D(dt));
  return { x: r.x.toNumber(), y: r.y.toNumber(), vx: r.vx.toNumber(), vy: r.vy.toNumber() };
}

/* ========================== МОДЕЛИРОВАНИЕ ========================== */

function fail(code: SimulationErrorCode, message: string, issues?: string[]): SimulationFailure {
  const details = issues && issues.length > 0 ? `: ${issues.join('; ')}` : '';
  return { success: false, error: `${message}${details}`, code, issues };
}

// Лёгкая защитная проверка без zod: на случай, если Core вызвали напрямую, мимо схемы.
function validateInput(p: CalculateInput): string[] {
  const issues: string[] = [];
  const numeric = ['mass', 'q1', 'q2', 'initialX', 'initialY', 'initialVx', 'initialVy', 'duration'] as const;
  for (const key of numeric) {
    if (typeof p[key] !== 'number' || !Number.isFinite(p[key])) {
      issues.push(`${key}: должно быть конечным числом`);
    }
  }
  if (!(p.mass > 0)) issues.push('mass: масса должна быть положительной');
  if (!(p.duration > 0)) issues.push('duration: продолжительность должна быть положительной');
  if (!Number.isInteger(p.stepsPerCharacteristicTime) || p.stepsPerCharacteristicTime <= 0) {
    issues.push('stepsPerCharacteristicTime: должно быть положительным целым');
  }
  if (p.minDistance !== undefined && !(p.minDistance > 0)) {
    issues.push('minDistance: должно быть положительным числом');
  }
  if (typeof p.adaptiveStep !== 'boolean') issues.push('adaptiveStep: должно быть boolean');
  if (!Number.isInteger(p.maxSteps) || p.maxSteps <= 0) issues.push('maxSteps: должно быть положительным целым');
  if (!Number.isInteger(p.precision) || p.precision < 15 || p.precision > 100) {
    issues.push('precision: целое от 15 до 100');
  }
  return issues;
}

function toPoint(c: Ctx, t: Decimal, s: S): TrajectoryPoint {
  const v2 = s.vx.mul(s.vx).plus(s.vy.mul(s.vy));
  const r = s.x.mul(s.x).plus(s.y.mul(s.y)).sqrt();

  const K = c.m.mul(v2).div(2); // Кинетическая энергия
  const U = c.kqq.div(r); // Потенциальная энергия

  return {
    time: t.toNumber(),
    x: s.x.toNumber(),
    y: s.y.toNumber(),
    vx: s.vx.toNumber(),
    vy: s.vy.toNumber(),
    energy: K.plus(U).toNumber(),
    kineticEnergy: K.toNumber(),
    potentialEnergy: U.toNumber(),
  };
}

function isFiniteState(s: S): boolean {
  return s.x.isFinite() && s.y.isFinite() && s.vx.isFinite() && s.vy.isFinite();
}

// Полный расчёт траектории. Не бросает исключений на плохих данных: возвращает { success: false, error }.
export function simulateTrajectory(p: CalculateInput): SimulationResult {
  const issues = validateInput(p);

  // FAIL FAST: если данные невалидны, выходим сразу, не начиная расчёт
  if (issues.length > 0) {
    return fail('INVALID_PARAMETERS', 'Некорректные параметры расчёта', issues);
  }

  const D = Decimal.clone({ precision: p.precision, rounding: Decimal.ROUND_HALF_EVEN });
  const m = new D(p.mass);
  const kqq = new D(COULOMB_CONSTANT).mul(new D(p.q1)).mul(new D(p.q2));
  const c: Ctx = { D, m, kqq };

  const duration = new D(p.duration);
  const N = new D(p.stepsPerCharacteristicTime);

  let s: S = {
    x: new D(p.initialX),
    y: new D(p.initialY),
    vx: new D(p.initialVx),
    vy: new D(p.initialVy),
  };

  const r0 = s.x.mul(s.x).plus(s.y.mul(s.y)).sqrt();

  // FAIL FAST: проверки физики до старта цикла
  if (r0.isZero()) {
    return fail('SINGULARITY', 'Начальное положение совпадает с неподвижным зарядом (r = 0): модель сингулярна');
  }

  const minDistance = new D(p.minDistance ?? r0.mul(DEFAULT_MIN_DISTANCE_FRACTION).toNumber());
  if (minDistance.gte(r0)) {
    return fail('MIN_DISTANCE_TOO_LARGE', 'minDistance должен быть меньше начального расстояния до заряда');
  }

  // Характерное время tc = sqrt(m r0^3 / (k |q1 q2|)) и базовый шаг dt = tc / N.
  const interacting = !kqq.isZero();
  const tc = interacting ? m.mul(r0.pow(3)).div(kqq.abs()).sqrt() : null;
  const dt = tc ? tc.div(N) : duration.div(N);

  const E0 = energy(c, s);
  const eps = new D('1e-30');
  const E0denom = Decimal.max(E0.abs(), eps);

  let t = new D(0);
  const points: TrajectoryPoint[] = [toPoint(c, t, s)];
  let maxDev = new D(0);
  let steps = 0;
  let status: SimulationStatus = 'completed';

  // Умное прореживание: оцениваем реальное количество шагов, чтобы отдать не более 2000 точек
  const estimatedSteps = Math.min(p.maxSteps, Math.floor(duration.div(dt).toNumber()));
  const sampleRate = Math.max(1, Math.floor(estimatedSteps / MAX_OUTPUT_POINTS));

  while (t.lt(duration)) {
    const r = s.x.mul(s.x).plus(s.y.mul(s.y)).sqrt();
    if (r.lte(minDistance)) {
      status = 'min_distance_reached';
      break;
    }
    if (steps >= p.maxSteps) {
      status = 'max_steps_reached';
      break;
    }

    // Локальный шаг: не больше базового и (при adaptiveStep) не больше локального tc(r) / N.
    let h = dt;
    if (p.adaptiveStep && interacting) {
      const local = m.mul(r.pow(3)).div(kqq.abs()).sqrt().div(N);
      if (local.lt(h)) h = local;
    }
    const remaining = duration.minus(t);
    if (h.gte(remaining)) h = remaining;

    s = rk4Step(c, s, h);
    t = h.eq(remaining) ? duration : t.plus(h);
    steps++;

    if (!isFiniteState(s)) {
      return fail('NUMERIC_FAILURE', `Расчёт разошёлся на шаге ${steps} (t = ${t.toString()} с)`);
    }
    if (s.x.isZero() && s.y.isZero()) {
      return fail('SINGULARITY', `Частица попала в точку расположения заряда (r = 0) на шаге ${steps}`);
    }

    const E = energy(c, s);
    const dev = E.minus(E0).abs().div(E0denom);
    if (dev.gt(maxDev)) maxDev = dev;

    if (steps % sampleRate === 0 || t.eq(duration)) {
      points.push(toPoint(c, t, s));
    }
  }

  // Гарантируем, что самая последняя точка траектории (если уткнулись в лимит) попадет на график
  const lastPoint = points[points.length - 1];
  if (lastPoint && lastPoint.time !== t.toNumber()) {
    points.push(toPoint(c, t, s));
  }

  const message =
    status === 'completed'
      ? 'Расчёт завершён'
      : status === 'min_distance_reached'
        ? `Расчёт остановлен: расстояние до заряда достигло минимально допустимого (${minDistance.toString()} м)`
        : `Расчёт остановлен: достигнут лимит шагов (${p.maxSteps})`;

  return {
    success: true,
    points,
    initialEnergy: E0.toNumber(),
    maxRelativeEnergyError: maxDev.toNumber(),
    timeStep: dt.toNumber(),
    characteristicTime: tc ? tc.toNumber() : null,
    characteristicPeriod: tc ? tc.mul(2).mul(D.acos(-1)).toNumber() : null,
    steps,
    reachedTime: t.toNumber(),
    status,
    message,
  };
}

// Проверка сходимости (п. 9 ТЗ): расчёт с исходным N и с N * factor.
export function compareStepRefinement(input: CalculateInput, factor = 2): StepRefinementReport | SimulationFailure {
  const base = simulateTrajectory(input);
  if (!base.success) return base;
  const refined = simulateTrajectory({
    ...input,
    stepsPerCharacteristicTime: Math.round(input.stepsPerCharacteristicTime * factor),
  });
  if (!refined.success) return refined;

  const a = base.points[base.points.length - 1];
  const b = refined.points[refined.points.length - 1];
  if (!a || !b) return fail('NUMERIC_FAILURE', 'Пустая траектория: нечего сравнивать');
  return {
    baseSteps: base.steps,
    refinedSteps: refined.steps,
    baseMaxRelativeEnergyError: base.maxRelativeEnergyError,
    refinedMaxRelativeEnergyError: refined.maxRelativeEnergyError,
    finalPositionDifference: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

/* ============================ СЕРВИС ============================== */

// Тонкая обёртка над чистыми функциями для DI (NestJ провайдер).
export class ChargeSimulator {
  // симуляция
  calculate(input: CalculateInput): SimulationResult {
    return simulateTrajectory(input);
  }
  // проверка сходимости (для тестов)
  checkConvergence(input: CalculateInput, factor = 2): StepRefinementReport | SimulationFailure {
    return compareStepRefinement(input, factor);
  }
}

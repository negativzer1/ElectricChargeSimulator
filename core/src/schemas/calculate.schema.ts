import { z } from 'zod';

export const calculateInputSchema = z.object({
  // обязательные параметры (СИ) 
  mass: z.number().positive(), // кг
  q1: z.number(), // Кл, неподвижный заряд
  q2: z.number(), // Кл, движущийся заряд
  initialX: z.number(), // м
  initialY: z.number(), // м
  initialVx: z.number(), // м/с
  initialVy: z.number(), // м/с
  duration: z.number().positive(), // с
  // N, шагов на характерное время
  stepsPerCharacteristicTime: z.number().int().positive(), 

  
  // необязательные настройки 
  /**
   * Минимально допустимое расстояние до q1, м.
   * Значения по умолчанию нет: оно зависит от начального расстояния r0
   * (по умолчанию Core берёт 1e-3 * r0), а схема r0 не знает.
   */
  minDistance: z.number().positive().optional(),

  // Уменьшать шаг вблизи заряда
  adaptiveStep: z.boolean().default(true),

  // защита сервера от слишком долгих расчётов
  maxSteps: z.number().int().positive().default(200_000),

  // число значащих цифр внутренней арифметики decimal.js
  precision: z.number().int().min(15).max(100).default(30),
});


export type CalculateInput = z.infer<typeof calculateInputSchema>;
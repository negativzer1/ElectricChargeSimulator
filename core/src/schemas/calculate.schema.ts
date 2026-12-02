import { z } from 'zod';

export const calculateInputSchema = z.object({
  mass: z.number().positive(),
  q1: z.number(),
  q2: z.number(),
  initialX: z.number(),
  initialY: z.number(),
  initialVx: z.number(),
  initialVy: z.number(),
  duration: z.number().positive(),
  stepsPerCharacteristicTime: z.number().int().positive(),
});

export type CalculateInput = z.infer<typeof calculateInputSchema>;

import { calculateInputSchema } from '@simulator/core';
import { createZodDto } from 'nestjs-zod';

export class CalculateDto extends createZodDto(calculateInputSchema) {}

import { BadRequestException } from '@nestjs/common';
import { createZodValidationPipe, ZodValidationPipe } from 'nestjs-zod';
import { ZodError } from 'zod';
import { fromError } from 'zod-validation-error';

export const AppValidationPipe: typeof ZodValidationPipe = createZodValidationPipe({
  createValidationException: (error: unknown) => {
    if (error instanceof ZodError) {
      const validationError = fromError(error);
      return new BadRequestException(validationError.message);
    }

    return new BadRequestException('Validation failed');
  },
});

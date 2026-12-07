import { HttpException, HttpStatus } from '@nestjs/common';
import { createZodValidationPipe, ZodValidationPipe } from 'nestjs-zod';
import { ZodError } from 'zod';
import { fromError } from 'zod-validation-error';

export const AppValidationPipe: typeof ZodValidationPipe = createZodValidationPipe({
  createValidationException: (error: unknown) => {
    if (error instanceof ZodError) {
      const validationError = fromError(error);

      return new HttpException(
        {
          success: false,
          error: `Ошибка входных данных: ${validationError.message}`,
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    return new HttpException(
      {
        success: false,
        error: 'Ошибка валидации данных',
      },
      HttpStatus.BAD_REQUEST,
    );
  },
});

import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AppValidationPipe } from './pipes/app-validation.pipe.js';

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useClass: AppValidationPipe,
    },
  ],
})
export class InfraModule {}

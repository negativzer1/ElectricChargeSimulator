import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { InfraModule } from './infra/infra.module.js';
import { ChargeSimulator } from '@simulator/core';

@Module({
  imports: [InfraModule],
  controllers: [AppController],
  providers: [ChargeSimulator],
})
export class AppModule {}

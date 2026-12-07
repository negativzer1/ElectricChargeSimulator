import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ChargeSimulator } from '@simulator/core';
import { AppController } from './app.controller.js';
import { InfraModule } from './infra/infra.module.js';

@Module({
  imports: [
    InfraModule,
    ServeStaticModule.forRoot({
      rootPath: join(import.meta.dirname, '..', '..', '..', 'ui'),
      exclude: ['/api/{*path}'],
      serveStaticOptions: {
        index: 'index.html',
      },
    }),
  ],
  controllers: [AppController],
  providers: [ChargeSimulator],
})
export class AppModule {}

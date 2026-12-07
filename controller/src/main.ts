import { NestFactory } from '@nestjs/core';
import open from 'open';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api', {
    exclude: ['health', 'metrics'], // or { path: 'health', method: RequestMethod.GET }
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  const url = `http://localhost:${port}`;
  console.log(`Server is running on ${url}`);

  if (process.env.NODE_ENV !== 'test') {
    await open(url);
  }
}

await bootstrap();

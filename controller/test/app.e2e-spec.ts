import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api', { exclude: ['health', 'metrics'] });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/simulation/calculate', () => {
    // 1. Проверка успешного сценария
    it('должен вернуть 200 и корректный массив точек (с прореживанием)', async () => {
      const validPayload = {
        mass: 0.001,
        q1: 0.05,
        q2: 0.01,
        initialX: 1.0,
        initialY: 0.0,
        initialVx: 0.05,
        initialVy: 0.0866,
        duration: 10.0,
        stepsPerCharacteristicTime: 1000,
        maxSteps: 1000,
      };

      const response = await request(app.getHttpServer()).post('/api/simulation/calculate').send(validPayload).expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.points.length).toBeLessThanOrEqual(1005);
    });

    // 2. Проверка Fail Fast
    it('должен мгновенно вернуть 400 при неверной массе (Fail Fast)', async () => {
      const invalidPayload = {
        mass: -5,
        q1: 0.05,
        q2: 0.01,
        initialX: 1.0,
        initialY: 0.0,
        initialVx: 0.05,
        initialVy: 0.0866,
        duration: 10.0,
        stepsPerCharacteristicTime: 1000,
      };

      const response = await request(app.getHttpServer()).post('/api/simulation/calculate').send(invalidPayload).expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('mass');
      expect(response.body.error).toContain('Too small');
    });
  });
});

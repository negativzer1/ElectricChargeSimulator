import { Test, TestingModule } from '@nestjs/testing';
import { ChargeSimulator } from '@simulator/core';
import { AppController } from './app.controller.js';

describe('AppController', () => {
  let _appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [ChargeSimulator],
    }).compile();

    _appController = app.get<AppController>(AppController);
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { ChargeSimulator } from '@simulator/core';


describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [ChargeSimulator],
    }).compile();

    appController = app.get<AppController>(AppController);
  });
});

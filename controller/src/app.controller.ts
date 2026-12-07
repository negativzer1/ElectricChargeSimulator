import { BadRequestException, Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ChargeSimulator } from '@simulator/core';
import { CalculateDto } from './dto/calculate.dto.js';

@Controller('simulation')
export class AppController {
  constructor(private readonly simulator: ChargeSimulator) {}

  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  calculate(@Body() dto: CalculateDto) {
    const result = this.simulator.calculate(dto);
    if (!result.ok) throw new BadRequestException(result.error);
    return result;
  }
}

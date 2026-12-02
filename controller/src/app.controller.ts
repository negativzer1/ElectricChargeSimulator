import { BadRequestException, Body,Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, } from '@nestjs/common';
import { CalculateDto } from './dto/calculate.dto.js';
import { ChargeSimulator } from '@simulator/core';

@Controller('app')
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

import { BadRequestException, Body,Controller, Get, Param, ParseIntPipe, Post, } from '@nestjs/common';
import { AppService } from './app.service.js';
import { CalculateDto } from './dto/calculate.dto.js';

@Controller('app')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('hey/:id')
  getHello(@Param('id', ParseIntPipe) id: number) {
    if (id > 4) {
      throw new BadRequestException('Id must be lower then 4');
    }
    return id + this.appService.getHello();
  }

  @Post('calculate')
  calculate(@Body() dto: CalculateDto) {
    return dto.duration;
  }
}

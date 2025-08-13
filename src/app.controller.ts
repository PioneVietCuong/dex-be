import { Body, Controller, Get, Post } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('pool/transaction')
  async getTransaction() {
    return await this.appService.getTransaction();
  }

  @Post('pool/transaction/handle')
  async handleTransaction(@Body('txhash') txhash: string) {
    return await this.appService.handleTransaction(txhash);
  }
}

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PoolTransaction } from './pool-transaction.entity';
import { Repository } from 'typeorm';
import { ethers, formatUnits } from 'ethers';
import Decimal from 'decimal.js';
import {
  FACTORY_ABI,
  FACTORY_ADDRESS,
  POOL_ABI,
  RPC_URL,
} from './app.constant';

@Injectable()
export class AppService {
  constructor(
    @InjectRepository(PoolTransaction)
    private readonly poolTransactionRepository: Repository<PoolTransaction>,
  ) {}

  async handleTransaction(txhash: string) {
    let poolTransaction = await this.poolTransactionRepository.findOne({
      where: { txhash },
    });

    if (poolTransaction) {
      throw new BadRequestException();
    }

    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const poolInterface = new ethers.Interface(POOL_ABI);
    const txReceipt = await provider.waitForTransaction(txhash);

    if (!txReceipt || txReceipt.status !== 1) {
      throw new NotFoundException();
    }

    const block = await provider.getBlock(txReceipt.blockNumber);
    const createdAt = new Date(block!.timestamp * 1000);
    const parsedLogs = txReceipt.logs.map((log) => poolInterface.parseLog(log));
    const transferLog = parsedLogs.find(
      (parsedLog) => parsedLog?.name === 'Transfer',
    );
    const poolEventLog = parsedLogs.find((parsedLog) => {
      return (
        parsedLog?.name === 'Mint' ||
        parsedLog?.name === 'Burn' ||
        parsedLog?.name === 'Swap'
      );
    });
    const fromAddress: string = transferLog?.args?.[0];
    const poolAddress: string = transferLog?.args?.[1];
    const poolTransactionType =
      poolEventLog?.name === 'Mint'
        ? 'Add'
        : poolEventLog?.name === 'Burn'
          ? 'Remove'
          : poolEventLog?.name === 'Swap'
            ? 'Swap'
            : null;
    const argsParsed = poolEventLog?.args.map((arg) =>
      typeof arg === 'bigint' ? formatUnits(arg) : arg,
    );
    let amount0: string;
    let amount1: string;

    if (!poolTransactionType) {
      throw new NotFoundException();
    }

    if (poolTransactionType === 'Swap') {
      if (Decimal(argsParsed?.[1]).greaterThan(0)) {
        amount0 = argsParsed?.[1];
        amount1 = Decimal(argsParsed?.[4]).mul(-1).toString();
      } else {
        amount0 = Decimal(argsParsed?.[3]).mul(-1).toString();
        amount1 = argsParsed?.[2];
      }
    } else {
      amount0 = argsParsed?.[1];
      amount1 = argsParsed?.[2];
    }

    const { token0Address, token1Address } = await this.import(poolAddress);

    poolTransaction = new PoolTransaction({
      txhash,
      fromAddress,
      type: poolTransactionType,
      poolAddress,
      amount0,
      amount1,
      createdAt,
      token0Address,
      token1Address,
    });
    await this.poolTransactionRepository.save(poolTransaction);

    return poolTransaction;
  }

  async import(poolAddress: string) {
    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const poolContract = new ethers.Contract(poolAddress, POOL_ABI, provider);
    let token0Address: string;
    let token1Address: string;
    try {
      token0Address = await poolContract.token0();
      token1Address = await poolContract.token1();
    } catch (error) {
      throw new NotFoundException();
    }

    const factoryContract = new ethers.Contract(
      FACTORY_ADDRESS,
      FACTORY_ABI,
      provider,
    );
    const pairAddress = await factoryContract.getPair(
      token0Address,
      token1Address,
    );

    if (pairAddress.toLowerCase() !== poolAddress.toLowerCase()) {
      throw new NotFoundException();
    }

    return { poolAddress, token0Address, token1Address };
  }

  async getTransaction() {
    return this.poolTransactionRepository.find({
      order: { createdAt: 'DESC' },
    });
  }
}

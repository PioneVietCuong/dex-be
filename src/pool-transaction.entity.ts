import {
  Column,
  CreateDateColumn,
  DeepPartial,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity()
export class PoolTransaction {
  constructor(entity: DeepPartial<PoolTransaction>) {
    Object.assign(this, entity);
  }

  @PrimaryGeneratedColumn({ type: 'int' })
  id: number;

  @Column('char', { length: 42 })
  fromAddress: string;

  @Column('varchar', { length: 6, comment: 'Swap, Add, Remove' })
  type: string;

  @Column('char', { length: 66 })
  txhash: string;

  @Column('char', { length: 42 })
  poolAddress: string;

  @Column('decimal', { precision: 36, scale: 18 })
  amount0: string;

  @Column('decimal', { precision: 36, scale: 18 })
  amount1: string;

  @Column('char', { length: 42 })
  token0Address: string;

  @Column('char', { length: 42 })
  token1Address: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PaymentOrderStatus, PaymentProviderId } from '../types/billing.types';

@Entity('billing_payment_order')
@Index('idx_billing_order_user', ['userId'])
@Index('idx_billing_order_session', ['providerSessionId'], { unique: true })
export class PaymentOrder {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'varchar', length: 64 })
  userId: string;

  @Column({ name: 'product_id', type: 'int' })
  productId: number;

  @Column({ name: 'packagetype_id', type: 'bigint' })
  packagetypeId: number;

  @Column({ name: 'provider', type: 'varchar', length: 32 })
  provider: PaymentProviderId;

  @Column({ name: 'provider_session_id', type: 'varchar', length: 128 })
  providerSessionId: string;

  @Column({ name: 'amount_cny', type: 'decimal', precision: 10, scale: 2 })
  amountCny: number;

  @Column({ name: 'status', type: 'varchar', length: 32 })
  status: PaymentOrderStatus;

  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

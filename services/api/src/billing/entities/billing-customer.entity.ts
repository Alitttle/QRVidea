import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PaymentProviderId } from '../types/billing.types';

@Entity('billing_customer')
@Index('idx_billing_customer_user_provider', ['userId', 'provider'], {
  unique: true,
})
export class BillingCustomer {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'varchar', length: 64 })
  userId: string;

  @Column({ name: 'provider', type: 'varchar', length: 32 })
  provider: PaymentProviderId;

  @Column({ name: 'provider_customer_id', type: 'varchar', length: 128 })
  providerCustomerId: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

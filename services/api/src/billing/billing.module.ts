import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { PackageFulfillmentService } from './package-fulfillment.service';
import { PaymentOrder } from './entities/payment-order.entity';
import { BillingCustomer } from './entities/billing-customer.entity';
import { StripePayClient } from './payment/stripe/stripe-pay.client';
import { StripePaymentProvider } from './payment/stripe/stripe-payment.provider';
import { PaymentProviderFactory } from './payment/payment-provider.factory';
import { User } from '../user/entity/user.entity';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { PackagetypeService } from '../user/packagetype.service';
import { Packagetype } from '../user/entity/packagetype.entity';
import { ResourceCheckModule } from '../resource-check/resource-check.module';
import { UserPackageService } from '../user/user-package.service';

@Module({
  imports: [
    ResourceCheckModule,
    TypeOrmModule.forFeature([PaymentOrder, BillingCustomer, User], 'default'),
    TypeOrmModule.forFeature([AvailableTraffic, Packagetype], 'polyv'),
  ],
  controllers: [BillingController],
  providers: [
    BillingService,
    PackageFulfillmentService,
    UserPackageService,
    PackagetypeService,
    StripePayClient,
    StripePaymentProvider,
    PaymentProviderFactory,
  ],
  exports: [BillingService, PaymentProviderFactory],
})
export class BillingModule {}

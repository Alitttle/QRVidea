import { DataSource, EntitySchema } from 'typeorm';
import mysql from 'mysql2/promise';
import { BillingService } from '../../src/billing/billing.service';
import { PackageFulfillmentService } from '../../src/billing/package-fulfillment.service';
import { PaymentOrder } from '../../src/billing/entities/payment-order.entity';
import { User } from '../../src/user/entity/user.entity';
import { AvailableTraffic } from '../../src/user/entity/available-traffic.entity';
import { UserConfigItemEntity } from '../../src/user/entity/user-config-item.entity';
import { UserPackageService } from '../../src/user/user-package.service';
import { TrialService } from '../../src/trial/trial.service';
import { STRIPE_METADATA_SOURCE } from '../../src/billing/types/billing.types';

if (process.env.QRVEO_BILLING_MYSQL_TEST !== '1') throw Error('Requires the isolated MySQL on 127.0.0.1:23306');
const connection = { host: '127.0.0.1', port: 23306, user: 'root', password: '' };
const suffix = `${process.pid}_${Date.now()}`;
const ordersSchema = `qrvidea_billing_${suffix}`;
const quotaSchema = `qrvidea_quota_${suffix}`;
const plan = { id: 124, flow: 2000, space: 1000, addvalidity: 1, datetype: 3 };

describe('billing fulfillment across two schemas on an isolated real MySQL', () => {
  let admin: mysql.Connection;
  let db: DataSource;
  let quotaDb: DataSource;
  let service: BillingService;
  let fulfillment: PackageFulfillmentService;
  let trial: TrialService;
  let stripe: { retrieveCheckoutSession: jest.Mock };
  const created: string[] = [];

  beforeAll(async () => {
    admin = await mysql.createConnection(connection);
    const [rows] = await admin.query('SELECT @@port AS port, @@datadir AS datadir');
    const actual = (rows as any[])[0];
    if (Number(actual.port) !== 23306 || !String(actual.datadir).replaceAll('\\', '/').endsWith('/qrveo-isolated-mysql-20261111/')) {
      throw Error('Refusing to use a database outside the disposable test server');
    }
    for (const schema of [ordersSchema, quotaSchema]) {
      await admin.query(`CREATE DATABASE \`${schema}\``);
      created.push(schema);
    }
    const users = new EntitySchema({ name: 'User', target: User, tableName: 'user', database: ordersSchema, columns: {
      userId: { type: String, primary: true, length: 50 },
      packagetypeId: { type: Number, nullable: true }, status: { type: String, nullable: true }, note: { type: String, nullable: true },
    } });
    const orders = new EntitySchema({ name: 'PaymentOrder', target: PaymentOrder, tableName: 'billing_payment_order', database: ordersSchema, columns: {
      id: { type: Number, primary: true, generated: true }, userId: { type: String, name: 'user_id' },
      productId: { type: Number, name: 'product_id' }, packagetypeId: { type: Number, name: 'packagetype_id' },
      provider: { type: String }, providerSessionId: { type: String, name: 'provider_session_id', unique: true },
      amountCny: { type: 'decimal', precision: 10, scale: 2, name: 'amount_cny' },
      status: { type: String }, paidAt: { type: Date, name: 'paid_at', nullable: true },
    } });
    const quotas = new EntitySchema({ name: 'AvailableTraffic', target: AvailableTraffic, tableName: 'available_traffic', database: quotaSchema, columns: {
      id: { type: Number, primary: true, generated: true }, userid: { type: String, length: 10 },
      flow: { type: Number, nullable: true }, space: { type: Number, nullable: true }, buyflow: { type: Number, default: 0 },
      Payment: { type: Number, default: 0 }, consumption: { type: Number, default: 0 }, consumptionflow: { type: Number, default: 0 },
      expirationtime: { type: Date, nullable: true }, lastrecharge: { type: Date, nullable: true },
      datetime: { type: Date, nullable: true }, del: { type: Number, default: 0 },
    } });
    const configs = new EntitySchema({ name: 'UserConfigItemEntity', target: UserConfigItemEntity, tableName: 'user_config_item', database: quotaSchema, columns: {
      userId: { type: String, primary: true }, configKey: { type: String, primary: true }, configValue: { type: 'text' },
    } });
    db = await new DataSource({ type: 'mysql', ...connection, username: connection.user, database: ordersSchema,
      entities: [users, orders, quotas, configs], synchronize: true, extra: { connectionLimit: 8 } }).initialize();
    quotaDb = await new DataSource({ type: 'mysql', ...connection, username: connection.user, database: quotaSchema,
      entities: [quotas], synchronize: false }).initialize();
    const packages = { getPackagetype: jest.fn().mockResolvedValue(plan) };
    const userPackages = new UserPackageService(quotaDb.getRepository(AvailableTraffic), {} as never, db.getRepository(User), packages as never);
    fulfillment = new PackageFulfillmentService(db.getRepository(User), packages as never, userPackages);
    stripe = { retrieveCheckoutSession: jest.fn() };
    service = new BillingService(db.getRepository(PaymentOrder), {} as never, db.getRepository(User), fulfillment, stripe as never, userPackages, packages as never);
    trial = new TrialService(db.getRepository(User), db.getRepository(UserConfigItemEntity), quotaDb.getRepository(AvailableTraffic));
  }, 30000);

  beforeEach(async () => {
    jest.restoreAllMocks();
    for (const entity of [PaymentOrder, AvailableTraffic, UserConfigItemEntity, User]) await db.getRepository(entity).clear();
    await db.getRepository(User).save({ userId: 'owner', packagetypeId: 49, status: 'TRIAL', note: 'QRVEO_FREE_TRIAL' } as any);
    await db.getRepository(UserConfigItemEntity).save({ userId: 'owner', configKey: 'qrveo.trial.v1', configValue: JSON.stringify({
      basePackageId: 49, startedAt: Date.now() - 15 * 86400000, qrCodes: 2, bytes: 100, transcodes: 1, scans: 5,
    }) });
    stripe.retrieveCheckoutSession.mockImplementation(async (id: string) => {
      const order = await db.getRepository(PaymentOrder).findOneByOrFail({ providerSessionId: id });
      return { id, status: 'complete', payment_status: 'paid', metadata: {
        source: STRIPE_METADATA_SOURCE, userId: order.userId, productId: String(order.productId),
        packagetypeId: String(order.packagetypeId), orderId: String(order.id),
      } };
    });
  });

  afterAll(async () => {
    if (quotaDb?.isInitialized) await quotaDb.destroy();
    if (db?.isInitialized) await db.destroy();
    for (const schema of created.reverse()) await admin.query(`DROP DATABASE \`${schema}\``);
    await admin?.end();
  });

  const createOrder = (id: string) => db.getRepository(PaymentOrder).save({
    userId: 'owner', productId: 1, packagetypeId: 124, provider: 'stripe', providerSessionId: id, amountCny: 1399, status: 'pending',
  });

  it('fulfills 20 concurrent callbacks once and restores expired trial access without resetting usage', async () => {
    await createOrder('cs_same');
    await expect(trial.assertPublic('owner')).rejects.toThrow();
    const grant = jest.spyOn(fulfillment, 'applyPackagePurchase');
    await Promise.all(Array.from({ length: 20 }, () => service.handleCheckoutCompleted('cs_same')));
    expect(grant).toHaveBeenCalledTimes(1);
    expect(await db.getRepository(PaymentOrder).findOneByOrFail({ providerSessionId: 'cs_same' })).toMatchObject({ status: 'paid' });
    expect(await quotaDb.getRepository(AvailableTraffic).findOneByOrFail({ userid: 'owner' })).toMatchObject({ Payment: 1399, space: 1000, flow: 2000 });
    await expect(trial.assertPublic('owner')).resolves.toBeUndefined();
    const state = JSON.parse((await db.getRepository(UserConfigItemEntity).findOneByOrFail({ userId: 'owner', configKey: 'qrveo.trial.v1' })).configValue);
    expect(state).toMatchObject({ qrCodes: 2, bytes: 100, transcodes: 1, scans: 5 });
  });

  it('rolls back user, quota and order after a failure following quota writes, then retries successfully', async () => {
    await createOrder('cs_retry');
    const realGrant = fulfillment.applyPackagePurchase.bind(fulfillment);
    jest.spyOn(fulfillment, 'applyPackagePurchase').mockImplementationOnce(async (...args) => {
      await realGrant(...args);
      throw Error('injected failure after quota write');
    });
    await expect(service.handleCheckoutCompleted('cs_retry')).rejects.toThrow('injected failure');
    expect(await db.getRepository(User).findOneByOrFail({ userId: 'owner' })).toMatchObject({ packagetypeId: 49 });
    expect(await quotaDb.getRepository(AvailableTraffic).count()).toBe(0);
    expect(await db.getRepository(PaymentOrder).findOneByOrFail({ providerSessionId: 'cs_retry' })).toMatchObject({ status: 'pending', paidAt: null });
    await expect(trial.assertPublic('owner')).rejects.toThrow();
    await service.handleCheckoutCompleted('cs_retry');
    expect(await quotaDb.getRepository(AvailableTraffic).findOneByOrFail({ userid: 'owner' })).toMatchObject({ Payment: 1399 });
    await expect(trial.assertPublic('owner')).resolves.toBeUndefined();
  });

  it('serializes separate purchases for one user without losing payment or validity increments', async () => {
    const expiry = new Date(2030, 4, 5, 12);
    await quotaDb.getRepository(AvailableTraffic).save({ userid: 'owner', Payment: 7, expirationtime: expiry, del: 0 });
    await quotaDb.getRepository(AvailableTraffic).save({ userid: 'other', Payment: 20, space: 777, del: 0 });
    await createOrder('cs_first'); await createOrder('cs_second');
    await Promise.all([service.handleCheckoutCompleted('cs_first'), service.handleCheckoutCompleted('cs_second')]);
    const quota = await quotaDb.getRepository(AvailableTraffic).findOneByOrFail({ userid: 'owner' });
    expect(quota.Payment).toBe(2805);
    const expected = new Date(expiry); expected.setFullYear(expected.getFullYear() + 2);
    expect(quota.expirationtime).toEqual(expected);
    expect(await quotaDb.getRepository(AvailableTraffic).findOneByOrFail({ userid: 'other' })).toMatchObject({ Payment: 20, space: 777 });
  });

  it('keeps unpaid checkout pending without changing entitlement', async () => {
    await createOrder('cs_unpaid');
    stripe.retrieveCheckoutSession.mockResolvedValue({ id: 'cs_unpaid', status: 'complete', payment_status: 'unpaid' });
    await service.handleCheckoutCompleted('cs_unpaid');
    expect(await db.getRepository(PaymentOrder).findOneByOrFail({ providerSessionId: 'cs_unpaid' })).toMatchObject({ status: 'pending' });
    expect(await quotaDb.getRepository(AvailableTraffic).count()).toBe(0);
    await expect(trial.assertPublic('owner')).rejects.toThrow();
  });
});

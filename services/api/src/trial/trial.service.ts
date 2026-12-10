import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'node:crypto';
import { Repository, EntityManager } from 'typeorm';
import { User } from '../user/entity/user.entity';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { UserStatus } from '../common/enums/user-status.enum';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { getEntitlementByPackagetypeId } from '../user/config/package-entitlements.config';
import config from '../config';
import { emptyTrial, TrialState, TRIAL_LIMITS, trialDeadline, trialExpired } from './trial-policy';

const STATE_KEY = 'qrveo.trial.v1';

function isGuestWorkspace(user: User): boolean {
  return user.status === UserStatus.TRIAL && user.note === 'QRVEO_FREE_TRIAL';
}

@Injectable()
export class TrialService {
  constructor(
    @InjectRepository(User, 'default') private readonly users: Repository<User>,
    @InjectRepository(UserConfigItemEntity, 'polyv') private readonly configs: Repository<UserConfigItemEntity>,
    @InjectRepository(AvailableTraffic, 'polyv') private readonly traffic: Repository<AvailableTraffic>,
  ) {}

  private get usesTrialDeadline(): boolean {
    return config.deployMode !== 'private' && config.billingEnabled !== false;
  }

  async isTrial(userId: string): Promise<boolean> {
    const user = await this.users.findOne({ where: { userId } });
    if (!user) return false;
    const guest = isGuestWorkspace(user);
    // Earlier releases initialized trial state for registered accounts too.
    if (!guest && !this.usesTrialDeadline) return false;

    const row = await this.configs.findOne({ where: { userId, configKey: STATE_KEY } });
    if (!row) return guest;
    const state = JSON.parse(row.configValue) as TrialState;
    const planId = Number(user.packagetypeId);
    if (Number.isFinite(planId) && planId !== Number(state.basePackageId) && !getEntitlementByPackagetypeId(planId).isFreeTier) {
      const plan = await this.traffic.findOne({ where: { userid: userId, del: 0 } });
      if (plan?.expirationtime && new Date(plan.expirationtime).getTime() > Date.now()) return false;
    }
    return true;
  }

  /** Initialize trial state once for an eligible account. */
  async initialize(userId: string): Promise<void> {
    const user = await this.users.findOneOrFail({ where: { userId } });
    if (!this.usesTrialDeadline && !isGuestWorkspace(user)) return;

    await this.configs.createQueryBuilder().insert().values({
      userId, configKey: STATE_KEY, configValue: JSON.stringify({ ...emptyTrial(), basePackageId: user.packagetypeId == null ? null : Number(user.packagetypeId) }), enabled: 'Y',
    }).orIgnore().execute();
  }

  async bindClient(userId: string, clientKey: string): Promise<void> {
    const configKey = this.receiptKey('client', clientKey);
    await this.configs.createQueryBuilder().insert().values({ userId, configKey, configValue: '1', enabled: 'Y' }).orIgnore().execute();
  }

  async findByClientKey(clientKey: string): Promise<string | null> {
    const row = await this.configs.findOne({ where: { configKey: this.receiptKey('client', clientKey) } });
    return row?.userId || null;
  }

  private async ensureState(userId: string): Promise<void> {
    const existing = await this.configs.findOne({ where: { userId, configKey: STATE_KEY } });
    if (existing) return;
    const user = await this.users.findOne({ where: { userId } });
    if (!user) throw new NotFoundException();
    // Legacy accounts keep their original deadline; a release must not restart them.
    const state = { ...emptyTrial(), basePackageId: user.packagetypeId == null ? null : Number(user.packagetypeId), startedAt: new Date(user.createdTime).getTime() };
    if (!Number.isFinite(state.startedAt)) throw new Error('Invalid legacy trial creation time');
    await this.configs.createQueryBuilder().insert().values({
      userId, configKey: STATE_KEY, configValue: JSON.stringify(state), enabled: 'Y',
    }).orIgnore().execute();
  }

  async status(userId: string) {
    if (!await this.isTrial(userId)) return null;
    await this.ensureState(userId);
    const row = await this.configs.findOneOrFail({ where: { userId, configKey: STATE_KEY } });
    const state = JSON.parse(row.configValue) as TrialState;
    const expiresAt = this.usesTrialDeadline ? trialDeadline(state) : null;
    return { ...state, expiresAt, expired: expiresAt !== null && Date.now() >= expiresAt, limits: TRIAL_LIMITS };
  }

  private reject(code: string, message: string): never {
    throw new ForbiddenException({ statusCode: 403, success: false, code, message });
  }

  async assertWritable(userId: string): Promise<void> {
    const state = await this.status(userId);
    if (state?.expired) this.reject('TRIAL_EXPIRED', 'Tu prueba ha terminado. Actualiza tu plan para continuar. Tus archivos se conservan.');
  }

  private async mutate(userId: string, action: (state: TrialState, manager: EntityManager) => Promise<void>) {
    if (!await this.isTrial(userId)) return;
    await this.ensureState(userId);
    await this.configs.manager.transaction(async manager => {
      const row = await manager.findOneOrFail(UserConfigItemEntity, {
        where: { userId, configKey: STATE_KEY }, lock: { mode: 'pessimistic_write' },
      });
      const state = JSON.parse(row.configValue) as TrialState;
      if (this.usesTrialDeadline && trialExpired(state)) this.reject('TRIAL_EXPIRED', 'Tu prueba ha terminado. Actualiza tu plan para continuar. Tus archivos se conservan.');
      await action(state, manager);
      row.configValue = JSON.stringify(state);
      await manager.save(UserConfigItemEntity, row);
    });
  }

  private receiptKey(kind: string, id: string) {
    return `qrveo.trial.${kind}.${createHash('sha256').update(id).digest('hex').slice(0, 32)}`;
  }

  /** Same resource/style/download is one code; the first successful reservation starts the clock. */
  async registerQr(userId: string, resource: string): Promise<void> {
    await this.mutate(userId, async (state, manager) => {
      const configKey = this.receiptKey('qr', resource);
      if (await manager.exists(UserConfigItemEntity, { where: { userId, configKey } })) return;
      if (state.qrCodes >= TRIAL_LIMITS.qrCodes) this.reject('TRIAL_QR_LIMIT', 'Este espacio de invitado admite hasta 3 códigos QR.');
      await manager.insert(UserConfigItemEntity, { userId, configKey, configValue: resource.slice(0, 256), enabled: 'Y' });
      state.qrCodes++;
      state.startedAt ??= Date.now();
    });
  }

  /** Upload IDs are generated by the server; retries adjust the existing reservation. */
  async reserveUpload(userId: string, id: string, bytes: number): Promise<void> {
    await this.reserveUploads(userId, [{ id, bytes }]);
  }

  /** One transaction prevents partial reservations and preserves existing retry receipts on failure. */
  async reserveUploads(userId: string, files: { id: string; bytes: number }[]): Promise<void> {
    await this.mutate(userId, async (state, manager) => {
      for (const { id, bytes } of files) {
        if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > TRIAL_LIMITS.fileBytes) this.reject('TRIAL_FILE_LIMIT', 'El archivo debe tener entre 1 byte y 100 MB.');
        const configKey = this.receiptKey('file', id);
        const receipt = await manager.findOne(UserConfigItemEntity, { where: { userId, configKey } });
        const previous = receipt ? Number(receipt.configValue) : 0;
        if (state.bytes - previous + bytes > TRIAL_LIMITS.storageBytes) this.reject('TRIAL_STORAGE_LIMIT', 'Este espacio de invitado admite hasta 500 MB de almacenamiento.');
        state.bytes += bytes - previous;
        await manager.save(UserConfigItemEntity, { ...receipt, userId, configKey, configValue: String(bytes), enabled: 'Y' });
      }
    });
  }

  async releaseUpload(userId: string, id: string, keepBytes = 0): Promise<void> {
    if (!Number.isSafeInteger(keepBytes) || keepBytes < 0) throw new Error('Invalid retained upload size');
    if (!await this.isTrial(userId)) return;
    // Releasing space is also allowed after expiry; it does not delete the actual object.
    await this.ensureState(userId);
    await this.configs.manager.transaction(async manager => {
      const row = await manager.findOneOrFail(UserConfigItemEntity, { where: { userId, configKey: STATE_KEY }, lock: { mode: 'pessimistic_write' } });
      const configKey = this.receiptKey('file', id);
      const receipt = await manager.findOne(UserConfigItemEntity, { where: { userId, configKey } });
      if (!receipt) return;
      const previous = Number(receipt.configValue);
      if (keepBytes > previous) throw new Error('Upload cleanup cannot increase a reservation');
      const state = JSON.parse(row.configValue) as TrialState;
      state.bytes = Math.max(0, state.bytes - previous + keepBytes);
      row.configValue = JSON.stringify(state);
      await manager.save(UserConfigItemEntity, row);
      if (keepBytes) await manager.save(UserConfigItemEntity, { ...receipt, configValue: String(keepBytes) });
      else await manager.delete(UserConfigItemEntity, { userId, configKey });
    });
  }

  async reserveTranscode(userId: string, id: string, duration: number, size: number): Promise<void> {
    if (!await this.isTrial(userId)) return;
    if (!Number.isFinite(duration) || duration <= 0 || duration > TRIAL_LIMITS.videoSeconds) this.reject('TRIAL_DURATION_LIMIT', 'Este espacio de invitado admite videos de hasta 3 minutos.');
    await this.reserveUpload(userId, id, size);
    await this.mutate(userId, async (state, manager) => {
      const configKey = this.receiptKey('encode', id);
      if (await manager.exists(UserConfigItemEntity, { where: { userId, configKey } })) return;
      if (state.transcodes >= TRIAL_LIMITS.transcodes) this.reject('TRIAL_TRANSCODE_LIMIT', 'Este espacio de invitado admite hasta 6 conversiones de video.');
      await manager.insert(UserConfigItemEntity, { userId, configKey, configValue: '1', enabled: 'Y' });
      state.transcodes++;
    });
  }

  async assertPublic(userId: string, countScan = false): Promise<void> {
    await this.mutate(userId, async state => {
      if (this.usesTrialDeadline && state.startedAt === null) this.reject('TRIAL_NOT_STARTED', 'Crea tu primer código QR para activar el acceso público.');
      if (countScan && state.scans >= TRIAL_LIMITS.scans) this.reject('TRIAL_SCAN_LIMIT', 'Este espacio de invitado alcanzó el límite de 1,000 escaneos.');
      if (countScan) state.scans++;
    });
  }
}

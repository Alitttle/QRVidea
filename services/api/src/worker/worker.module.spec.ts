import { SuperAuditAlert } from '../super-manager/platform/entities/super-audit-alert.entity';
import { SuperAuditSyncMeta } from '../super-manager/platform/entities/super-audit-sync-meta.entity';
import { VideoEntityFactory } from '../video/entity/video.entity';
import {
  WORKER_DEFAULT_ENTITIES,
  withWorkerPolyvVideoEntities,
} from './worker.module';

describe('WorkerModule', () => {
  describe('WORKER_DEFAULT_ENTITIES', () => {
    it('should include super audit entities for syncPlatformAuditAlerts cron', () => {
      expect(WORKER_DEFAULT_ENTITIES).toEqual(
        expect.arrayContaining([SuperAuditAlert, SuperAuditSyncMeta]),
      );
    });
  });

  describe('withWorkerPolyvVideoEntities', () => {
    it('should append video partition entities to polyv config', () => {
      const UserEntity = class UserEntity {};
      const config = withWorkerPolyvVideoEntities({
        type: 'mysql',
        entities: [UserEntity],
      });

      expect(config.entities).toEqual(
        expect.arrayContaining([
          UserEntity,
          ...Array.from(VideoEntityFactory.entities.values()),
        ]),
      );
      expect(Array.from(VideoEntityFactory.entities.values())).toHaveLength(36);
    });
  });
});

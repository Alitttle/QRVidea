import { VideoLog } from '../video/entity/video_log.entity';
import { UploadVideoQueue } from '../video/entity/video_pool.entity';
import { User } from '../user/entity/user.entity';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import {
  analyticsConnectionEntities,
  cuplayerConnectionEntities,
  polyvConnectionEntities,
} from './typeorm-connection-entities';

describe('typeorm-connection-entities', () => {
  it('keeps VideoLog on polyv only, not analytics (avoids cross-DB synchronize DROP INDEX races)', () => {
    expect(polyvConnectionEntities).toContain(VideoLog);
    expect(analyticsConnectionEntities).not.toContain(VideoLog);
  });

  it('registers cuplayer User and polyv UploadVideoQueue on the expected connections', () => {
    expect(cuplayerConnectionEntities).toContain(User);
    expect(polyvConnectionEntities).toContain(UploadVideoQueue);
    expect(cuplayerConnectionEntities).not.toContain(UploadVideoQueue);
  });

  it('registers CustomPage on cuplayer (default) for TasksService injection', () => {
    expect(cuplayerConnectionEntities).toContain(CustomPage);
  });

  it('registers quota metadata on default for atomic cross-database billing', () => {
    expect(cuplayerConnectionEntities).toContain(AvailableTraffic);
    expect(polyvConnectionEntities).toContain(AvailableTraffic);
  });
});

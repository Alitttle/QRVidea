import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { WorkerModule } from './worker.module';
import { TrialModule } from '../trial/trial.module';
import { TrialService } from '../trial/trial.service';
import { User } from '../user/entity/user.entity';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';

it('provides the trial ledger in the standalone worker context', async () => {
  const imports = Reflect.getMetadata('imports', WorkerModule) as unknown[];
  const context = await Test.createTestingModule({
    imports: imports.filter(value => value === TrialModule) as any[],
    providers: [{ provide: 'worker-trial-consumer', useFactory: (trial: TrialService) => trial, inject: [TrialService] }],
  })
    .overrideProvider(getRepositoryToken(User, 'default')).useValue({})
    .overrideProvider(getRepositoryToken(UserConfigItemEntity, 'polyv')).useValue({})
    .overrideProvider(getRepositoryToken(AvailableTraffic, 'polyv')).useValue({})
    .compile();
  try {
    expect(context.get('worker-trial-consumer')).toBeInstanceOf(TrialService);
  } finally {
    await context.close();
  }
});

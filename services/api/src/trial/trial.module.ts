import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../user/entity/user.entity';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { TrialService } from './trial.service';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([User], 'default'), TypeOrmModule.forFeature([UserConfigItemEntity, AvailableTraffic], 'polyv')],
  providers: [TrialService], exports: [TrialService],
})
export class TrialModule {}

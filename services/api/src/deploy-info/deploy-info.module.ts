import { Module } from '@nestjs/common';
import { DeployInfoController } from './deploy-info.controller';

@Module({
  controllers: [DeployInfoController],
})
export class DeployInfoModule {}

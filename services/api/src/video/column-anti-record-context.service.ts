import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { ClassifyVideo } from './entity/video_setting.entity';
import {
  parseColumnAntiRecordConfig,
  type ColumnAntiRecordConfig,
} from '../video-column/anti-record-config';

/**
 * 专栏防录屏上下文解析（D1 / §2.4）
 *
 * validUrl 载荷带 rid 信号时：查专栏配置 → enabled 且 vid 确属该专栏（classify 关系一次查询）
 * 才返回专栏配置；专栏不存在 / 未开启 / vid 不属专栏 → null（调用方回落视频 ext 现状路径）。
 */
@Injectable()
export class ColumnAntiRecordContextService {
  constructor(
    @InjectRepository(VideoColumn, 'default')
    private readonly videoColumnRepository: Repository<VideoColumn>,
    @InjectRepository(ClassifyVideo, 'default')
    private readonly classifyVideoRepository: Repository<ClassifyVideo>,
  ) {}

  async getEnabledColumnConfig(
    rid: string,
    vPoolId: string,
  ): Promise<ColumnAntiRecordConfig | null> {
    if (!rid || !vPoolId) {
      return null;
    }
    const column = await this.videoColumnRepository.findOne({
      where: { rid },
      select: ['columnId', 'antiRecordConfig'],
    });
    if (!column) {
      return null;
    }
    const config = parseColumnAntiRecordConfig(column.antiRecordConfig);
    if (!config || !config.enabled) {
      return null;
    }
    const inColumn = await this.classifyVideoRepository.exists({
      where: {
        classify: { classifyId: column.columnId },
        videoSetting: { video_pool_id: vPoolId },
      },
    });
    return inColumn ? config : null;
  }
}

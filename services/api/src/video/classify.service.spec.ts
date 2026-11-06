import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { HttpException, HttpStatus } from '@nestjs/common';
import { ClassifyService } from './classify.service';
import {
  Classify,
  ClassifyVideo,
  VideoSetting,
} from './entity/video_setting.entity';
import { VideoService } from './video.service';
import { MaterialService } from '../material/material.service';

describe('ClassifyService.getVideosByClassifyId', () => {
  let service: ClassifyService;
  let classifyRepository: { findOne: jest.Mock };
  let classifyVideoRepository: { createQueryBuilder: jest.Mock };
  let videoService: { getVideosBasicInfo: jest.Mock };
  let materialService: { getPdfMaterialMapByIds: jest.Mock };

  const queryBuilder = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    classifyRepository = { findOne: jest.fn() };
    classifyVideoRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    };
    videoService = { getVideosBasicInfo: jest.fn() };
    materialService = {
      getPdfMaterialMapByIds: jest.fn().mockResolvedValue(new Map()),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClassifyService,
        { provide: getDataSourceToken('default'), useValue: {} },
        { provide: VideoService, useValue: videoService },
        {
          provide: getRepositoryToken(Classify, 'default'),
          useValue: classifyRepository,
        },
        {
          provide: getRepositoryToken(ClassifyVideo, 'default'),
          useValue: classifyVideoRepository,
        },
        { provide: MaterialService, useValue: materialService },
      ],
    }).compile();

    service = module.get(ClassifyService);
  });

  it('should throw when classify does not exist', async () => {
    classifyRepository.findOne.mockResolvedValue(null);

    await expect(
      service.getVideosByClassifyId({ classifyId: 483 }),
    ).rejects.toMatchObject({
      status: HttpStatus.NOT_FOUND,
    } as Partial<HttpException>);
  });

  it('should omit intro/describ by default and skip null videoSetting', async () => {
    classifyRepository.findOne.mockResolvedValue({
      classifyId: 483,
      user: { userId: 'o8e5dd0baa' },
    });

    queryBuilder.getManyAndCount.mockResolvedValue([
      [
        {
          relationId: 1,
          order: 8000,
          updateTime: new Date('2026-08-01T01:00:00Z'),
          videoSetting: {
            video_pool_id: 'vid-1',
            title: '故障01',
            total_like_count: 1,
            pdf_material_id: null,
          },
        },
        {
          relationId: 2,
          order: 8016,
          updateTime: new Date('2026-08-01T01:00:00Z'),
          videoSetting: null,
        },
      ],
      2,
    ]);

    videoService.getVideosBasicInfo.mockResolvedValue([
      {
        videoPoolId: 'vid-1',
        title: '故障01',
        intro: '<p>很长的检修说明</p>',
        describ: '描述',
        coverImage: 'https://example.com/a.jpg',
      },
    ]);

    const result = await service.getVideosByClassifyId({
      classifyId: 483,
      page: 1,
      pageSize: 10,
    });

    expect(videoService.getVideosBasicInfo).toHaveBeenCalledWith(
      'o8e5dd0baa',
      ['vid-1'],
    );
    expect(result.total).toBe(2);
    expect(result.list).toHaveLength(1);
    expect(result.list[0].videoPoolId).toBe('vid-1');
    expect(result.list[0].intro).toBe('');
    expect(result.list[0].describ).toBe('');
  });

  it('should keep intro when includeIntro is true', async () => {
    classifyRepository.findOne.mockResolvedValue({
      classifyId: 483,
      user: { userId: 'o8e5dd0baa' },
    });

    queryBuilder.getManyAndCount.mockResolvedValue([
      [
        {
          relationId: 1,
          order: 8000,
          updateTime: new Date('2026-08-01T01:00:00Z'),
          videoSetting: {
            video_pool_id: 'vid-1',
            title: '故障01',
            total_like_count: 0,
            pdf_material_id: null,
          } as VideoSetting,
        },
      ],
      1,
    ]);

    videoService.getVideosBasicInfo.mockResolvedValue([
      {
        videoPoolId: 'vid-1',
        title: '故障01',
        intro: '<p>完整简介</p>',
        describ: '描述',
      },
    ]);

    const result = await service.getVideosByClassifyId({
      classifyId: 483,
      includeIntro: true,
    });

    expect(result.list[0].intro).toBe('<p>完整简介</p>');
    expect(result.list[0].describ).toBe('描述');
  });
});

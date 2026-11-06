import { Test, TestingModule } from '@nestjs/testing';
import { AlbumController } from './album.controller';
import { AlbumService } from './album.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Album } from './entity/album.entity';
import { AlbumGroup } from './entity/album-group.entity';
import { UserService } from '../user/user.service';
import { VideoService } from '../video/video.service';
import { CataService } from '../cata/cata.service';

describe('AlbumController', () => {
  let controller: AlbumController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlbumController],
      providers: [
        AlbumService,
        {
          provide: getRepositoryToken(Album, 'polyv'),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
            count: jest.fn(),
          },
        },
        {
          provide: UserService,
          useValue: {
            getMaxAlbumNumByUserId: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(AlbumGroup, 'polyv'),
          useValue: {
            save: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: VideoService,
          useValue: {
            // Add any methods that might be called by AlbumService
            findVideos: jest.fn(),
            getVideoById: jest.fn(),
          },
        },
        {
          provide: CataService,
          useValue: {
            // Add any methods that might be called by AlbumService
            findCataById: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AlbumController>(AlbumController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { UserVideoCategoryController } from './user-video-category.controller';
import { UserVideoCategoryService } from './user-video-category.service';
import { portResult } from '../common/common';
import {
  ListUserVideoCategoryItemsDetailedQueryDto,
  ListUserVideoCategoryItemsQueryDto,
  ListUserVideoCategoryTreeQueryDto,
} from './dto/user-video-category.dto';

describe('UserVideoCategoryController', () => {
  let controller: UserVideoCategoryController;
  let service: jest.Mocked<
    Pick<
      UserVideoCategoryService,
      'listCategoriesByParent' | 'listItemsDetailed' | 'listItems'
    >
  >;

  beforeEach(async () => {
    service = {
      listCategoriesByParent: jest
        .fn()
        .mockResolvedValue(portResult.success('ok', [])),
      listItemsDetailed: jest.fn().mockResolvedValue(portResult.success('ok', [])),
      listItems: jest.fn().mockResolvedValue(
        portResult.success('ok', {
          list: [],
          total: 0,
          page: 1,
          pageSize: 10,
        }),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserVideoCategoryController],
      providers: [
        {
          provide: UserVideoCategoryService,
          useValue: {
            createCategory: jest.fn(),
            updateCategory: jest.fn(),
            deleteCategory: jest.fn(),
            listCategoriesByParent: service.listCategoriesByParent,
            addVideo: jest.fn(),
            addColumn: jest.fn(),
            removeItem: jest.fn(),
            listItems: service.listItems,
            listItemsDetailed: service.listItemsDetailed,
          },
        },
      ],
    }).compile();

    controller = module.get(UserVideoCategoryController);
  });

  const req = { user: { userid: 'u1' } } as any;

  it('tree without parentId loads roots', async () => {
    const query = Object.assign(new ListUserVideoCategoryTreeQueryDto(), {
      polyvUserId: 'cc1',
    });
    await controller.tree(query);
    expect(service.listCategoriesByParent).toHaveBeenCalledWith('cc1', undefined);
  });

  it('tree with parentId loads children', async () => {
    const query = Object.assign(new ListUserVideoCategoryTreeQueryDto(), {
      parentId: 12,
      polyvUserId: 'cc1',
    });
    await controller.tree(query);
    expect(service.listCategoriesByParent).toHaveBeenCalledWith('cc1', 12);
  });

  it('listItemsDetailed should call service with categoryId', async () => {
    const query = Object.assign(new ListUserVideoCategoryItemsDetailedQueryDto(), {
      page: 2,
      pageSize: 5,
      polyvUserId: 'cc1',
    });
    await controller.listItemsDetailed({ categoryId: 7 } as any, query);
    expect(service.listItemsDetailed).toHaveBeenCalledWith('cc1', 7, query);
  });

  it('listItems should call service with user ids, categoryId and query', async () => {
    const query = Object.assign(new ListUserVideoCategoryItemsQueryDto(), {
      page: 2,
      pageSize: 5,
    });
    await controller.listItems(
      { user: { userid: 'u1' } } as any,
      { categoryId: 3 } as any,
      query,
    );
    expect(service.listItems).toHaveBeenCalledWith('u1', 3, query);
  });
});

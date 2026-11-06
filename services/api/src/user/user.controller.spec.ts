import { Test, TestingModule } from '@nestjs/testing';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { UserPackageService } from './user-package.service';
import { PackagetypeService } from './packagetype.service';
import { ManageAuthGuard } from '../auth/guards/manage.guard';

// Mock the guard
jest.mock('../auth/guards/manage.guard');

describe('UserController', () => {
  let controller: UserController;
  let userService: any;

  beforeEach(async () => {
    userService = {};

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        {
          provide: UserService,
          useValue: userService,
        },
        {
          provide: UserPackageService,
          useValue: {},
        },
        {
          provide: PackagetypeService,
          useValue: {},
        },
      ],
    })
      .overrideGuard(ManageAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<UserController>(UserController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes jwt email into updateProfile so save matches get-user', async () => {
    userService.updateProfile = jest.fn().mockResolvedValue({ success: true });
    const body = { contactName: 'Ada', orgName: 'Acme' };
    await controller.updateProfile(
      { user: { userid: 'jwt-user', email: 'a@b.com' } } as any,
      body as any,
    );
    expect(userService.updateProfile).toHaveBeenCalledWith(
      'jwt-user',
      body,
      'a@b.com',
    );
  });
});

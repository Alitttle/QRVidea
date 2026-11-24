import { TrialService } from '../trial/trial.service';
import { Test, TestingModule } from '@nestjs/testing';
import { CosController } from './cos.controller';
import { CosService } from './cos.service';
import { VideoColumnService } from '../video-column/video-column.service';
import { ColumnFormTemplateService } from '../video-column/column-form-template.service';
import { ViewerAuthGuard } from '../auth/guards/viewer.guard';
import { portResult } from '../common/common';
import { RequestWithUser } from '../types/request';

describe('CosController', () => {
  let controller: CosController;
  let cosService: jest.Mocked<CosService>;
  let videoColumnService: jest.Mocked<VideoColumnService>;
  let columnFormTemplateService: jest.Mocked<ColumnFormTemplateService>;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CosController],
      providers: [
        { provide: TrialService, useValue: { isTrial: jest.fn().mockResolvedValue(false) } },
        {
          provide: CosService,
          useValue: {
            getUploadCredential: jest.fn(),
            getMeterialCredential: jest.fn(),
          },
        },
        {
          provide: VideoColumnService,
          useValue: {
            getUserIdByColumnRid: jest.fn(),
          },
        },
        {
          provide: ColumnFormTemplateService,
          useValue: {
            getTemplateOwnerUserIdByTemplateId: jest.fn(),
          },
        },
      ],
    })
      .overrideGuard(ViewerAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get(CosController);
    cosService = module.get(CosService);
    videoColumnService = module.get(VideoColumnService);
    columnFormTemplateService = module.get(ColumnFormTemplateService);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getMeterialCredential', () => {
    const req = { user: { userid: 'cc-user-1', ccUserId: 'cc-user-1' } } as RequestWithUser;

    it('uses the same resource owner with and without an explicit material type', async () => {
      const differentIds = { user: { userid: 'session-account', ccUserId: 'resource-owner' } } as RequestWithUser;
      await controller.getMeterialCredential(differentIds, { type: 'image' });
      expect(cosService.getMeterialCredential).toHaveBeenCalledWith('resource-owner', true, 'image');
    });

    it('should call service with hasDate true when hasDate omitted', async () => {
      (cosService.getMeterialCredential as jest.Mock).mockResolvedValue(
        portResult.success('', { dir: 'x/' }),
      );

      await controller.getMeterialCredential(req, {});

      expect(cosService.getMeterialCredential).toHaveBeenCalledWith(
        'cc-user-1',
        true,
      );
    });

    it('should call service with hasDate true when hasDate is Y', async () => {
      (cosService.getMeterialCredential as jest.Mock).mockResolvedValue(
        portResult.success('', { dir: 'x/' }),
      );

      await controller.getMeterialCredential(req, { hasDate: 'Y' });

      expect(cosService.getMeterialCredential).toHaveBeenCalledWith(
        'cc-user-1',
        true,
      );
    });

    it('should call service with hasDate false when hasDate is N', async () => {
      (cosService.getMeterialCredential as jest.Mock).mockResolvedValue(
        portResult.success('', { dir: 'x/' }),
      );

      await controller.getMeterialCredential(req, { hasDate: 'N' });

      expect(cosService.getMeterialCredential).toHaveBeenCalledWith(
        'cc-user-1',
        false,
      );
    });
  });

  describe('getColumnCredential', () => {
    it('should return fail when column does not exist', async () => {
      (videoColumnService.getUserIdByColumnRid as jest.Mock).mockResolvedValue(null);

      const result = await controller.getColumnCredential({ rid: 'unknown' });

      expect(videoColumnService.getUserIdByColumnRid).toHaveBeenCalledWith('unknown');
      expect(cosService.getMeterialCredential).not.toHaveBeenCalled();
      expect(result.success).toBe(false);
      expect(result.message).toBe('专栏不存在');
    });

    it('should return credential when column exists', async () => {
      const userId = 'user-123';
      const credentialData = { dir: 'user-123/uploadmaterial/', bucket: 'cuplayer-material' };
      (videoColumnService.getUserIdByColumnRid as jest.Mock).mockResolvedValue(userId);
      (cosService.getMeterialCredential as jest.Mock).mockResolvedValue(
        portResult.success('', credentialData),
      );

      const result = await controller.getColumnCredential({ rid: 'a1b2c3d4' });

      expect(videoColumnService.getUserIdByColumnRid).toHaveBeenCalledWith('a1b2c3d4');
      expect(cosService.getMeterialCredential).toHaveBeenCalledWith(userId);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(credentialData);
    });
  });

  describe('getFormTemplateCredential', () => {
    it('should return fail when template does not exist', async () => {
      (
        columnFormTemplateService.getTemplateOwnerUserIdByTemplateId as jest.Mock
      ).mockResolvedValue(null);

      const result = await controller.getFormTemplateCredential({
        formTemplateId: 999,
      } as any);

      expect(
        columnFormTemplateService.getTemplateOwnerUserIdByTemplateId,
      ).toHaveBeenCalledWith(999);
      expect(cosService.getMeterialCredential).not.toHaveBeenCalled();
      expect(result.success).toBe(false);
      expect(result.message).toBe('表单模板不存在');
    });

    it('should return credential when template exists', async () => {
      const userId = 'owner-456';
      const credentialData = {
        dir: 'owner-456/uploadmaterial/',
        bucket: 'cuplayer-material',
      };
      (
        columnFormTemplateService.getTemplateOwnerUserIdByTemplateId as jest.Mock
      ).mockResolvedValue(userId);
      (cosService.getMeterialCredential as jest.Mock).mockResolvedValue(
        portResult.success('', credentialData),
      );

      const result = await controller.getFormTemplateCredential({
        formTemplateId: 3,
      } as any);

      expect(
        columnFormTemplateService.getTemplateOwnerUserIdByTemplateId,
      ).toHaveBeenCalledWith(3);
      expect(cosService.getMeterialCredential).toHaveBeenCalledWith(userId);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(credentialData);
    });
  });
});

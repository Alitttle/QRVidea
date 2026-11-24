import { EncoderService } from '../encoder/encoder.service';
import { RustfsProvider } from '../storage/rustfs.provider';
import ffmpeg from 'fluent-ffmpeg';
describe('video completion validates server ffprobe facts for trials', () => {
 const service = Object.create(EncoderService.prototype) as EncoderService;
 const storage = Object.create(RustfsProvider.prototype);
 const trialService = { isTrial: jest.fn().mockResolvedValue(true), reserveUpload: jest.fn() };
 beforeEach(() => {
  jest.clearAllMocks(); Object.assign(storage, { parseObjectRef: () => ({ bucket: 'video', key: 'source.mp4' }), presignGet: async () => 'http://internal.test/signed' });
  Object.assign(service, { trialService, storageFactory: { getProvider: () => storage } });
 });
 afterEach(() => jest.restoreAllMocks());
 it('probes a server-signed source and reserves actual source bytes', async () => {
  const probe = jest.spyOn(ffmpeg, 'ffprobe').mockImplementation(((url: string, cb: any) => cb(null, { format: { duration: 180, size: 54321 } })) as any);
  await service.validateTrialUpload('owner', 'video', 'https://public.test/source.mp4');
  expect(probe).toHaveBeenCalledWith('http://internal.test/signed', expect.any(Function));
  expect(trialService.reserveUpload).toHaveBeenCalledWith('owner', 'video', 54321);
 });
 it('rejects a video longer than 180 seconds before accepting completion', async () => {
  jest.spyOn(ffmpeg, 'ffprobe').mockImplementation(((url: string, cb: any) => cb(null, { format: { duration: 180.01, size: 1 } })) as any);
  await expect(service.validateTrialUpload('owner', 'video', 'source')).rejects.toThrow('La prueba permite videos');
  expect(trialService.reserveUpload).not.toHaveBeenCalled();
 });
});

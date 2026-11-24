import { of, lastValueFrom } from 'rxjs';
import { ForbiddenException } from '@nestjs/common';
import { TrialWriteInterceptor } from './trial-write.interceptor';
describe('expired trial account actions and child account writes', () => {
 const trial = { assertWritable: jest.fn().mockRejectedValue(new ForbiddenException()), isTrial: jest.fn().mockResolvedValue(true) };
 const interceptor = new TrialWriteInterceptor(trial as any, {} as any);
 const run = async (path: string) => {
  const context: any = { switchToHttp: () => ({ getRequest: () => ({ path, method: 'POST', user: { userid: 'child', ccUserId: 'owner' }, body: {}, params: {} }) }) };
  return lastValueFrom(await interceptor.intercept(context, { handle: () => of('allowed') }));
 };
 beforeEach(() => jest.clearAllMocks());
 it.each(['/billing/checkout', '/api/billing/payments/reconcile', '/auth/change-password', '/auth/trial/upgrade'])('retains account recovery and plan purchase after expiry: %s', async path => {
  await expect(run(path)).resolves.toBe('allowed'); expect(trial.assertWritable).not.toHaveBeenCalled();
 });
 it('uses the owner trial for child upload writes', async () => {
  await expect(run('/video/upload')).rejects.toThrow(ForbiddenException); expect(trial.assertWritable).toHaveBeenCalledWith('owner');
 });
});

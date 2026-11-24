import { CosController } from '../cos/cos.controller';
import { ForbiddenException } from '@nestjs/common';
import { TRIAL_LIMITS } from './trial-policy';
describe('viewer form upload credentials respect owner trial limits', () => {
 const controller = Object.create(CosController.prototype) as CosController;
 const trial = { isTrial: jest.fn().mockResolvedValue(true), assertWritable: jest.fn() };
 const cos = { getMeterialCredential: jest.fn() };
 beforeEach(() => { jest.clearAllMocks(); trial.assertWritable.mockReset(); Object.assign(controller, { trialService: trial, cosService: cos,
 videoColumnService: { getUserIdByColumnRid: async () => 'owner' }, columnFormTemplateService: { getTemplateOwnerUserIdByTemplateId: async () => 'owner' } }); });
 it('caps a viewer form credential to the owner trial file limit', async () => {
  await controller.getColumnCredential({ rid: 'column' });
  expect(trial.assertWritable).toHaveBeenCalledWith('owner');
  expect(cos.getMeterialCredential).toHaveBeenCalledWith('owner', true, undefined, TRIAL_LIMITS.fileBytes);
 });
 it('rejects an expired owner before issuing a form upload grant', async () => {
  trial.assertWritable.mockRejectedValue(new ForbiddenException());
  await expect(controller.getFormTemplateCredential({ formTemplateId: 'form' })).rejects.toThrow(ForbiddenException);
  expect(cos.getMeterialCredential).not.toHaveBeenCalled();
 });
});

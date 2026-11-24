import { TeamCollaborationService } from './team-collaboration.service';

describe('team workspace default branding', () => {
  const service = Object.create(TeamCollaborationService.prototype) as TeamCollaborationService;
  let workspaceRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let userRepo: { findOne: jest.Mock };

  beforeEach(() => {
    workspaceRepo = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn(value => value),
      save: jest.fn(async value => value),
    };
    userRepo = { findOne: jest.fn().mockResolvedValue({}) };
    Object.assign(service, { workspaceRepo, userRepo, memberRepo: { findOne: jest.fn().mockResolvedValue({ id: 'owner-member' }) } });
  });

  it('uses the new brand only when creating an otherwise unnamed workspace', async () => {
    const context = await (service as any).ensureContext({ ccUserId: 'owner', userid: 'session' });
    expect(context.workspace.name).toBe('QRVidea');
    expect(workspaceRepo.save).toHaveBeenCalledWith(expect.objectContaining({ ownerUserId: 'owner', name: 'QRVidea' }));
  });

  it('retains the account company as the preferred workspace name', async () => {
    userRepo.findOne.mockResolvedValue({ company: ' Mi empresa ' });
    const context = await (service as any).ensureContext({ ccUserId: 'owner', userid: 'session' });
    expect(context.workspace.name).toBe('Mi empresa');
  });

  it('does not overwrite an existing customer workspace', async () => {
    workspaceRepo.findOne.mockResolvedValue({ id: 'existing', name: 'Customer studio' });
    const context = await (service as any).ensureContext({ ccUserId: 'owner', userid: 'session' });
    expect(context.workspace.name).toBe('Customer studio');
    expect(workspaceRepo.save).not.toHaveBeenCalled();
  });
});

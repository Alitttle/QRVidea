import {
  canEditTask,
  getTeamCapabilities,
  normalizeTaskStatus,
} from './team-collaboration.acl';
import {
  TeamMemberRole,
  TeamTaskStatus,
} from './entities/team-collaboration.entity';

describe('team collaboration ACL', () => {
  it('grants every management capability to the workspace owner', () => {
    expect(getTeamCapabilities(TeamMemberRole.OWNER)).toEqual({
      manageMembers: true,
      manageMemberRoles: true,
      assignAdminRole: true,
      createTasks: true,
      updateAnyTask: true,
      createShares: true,
      revokeAnyShare: true,
    });
  });

  it('lets administrators manage members but not grant another admin', () => {
    const capabilities = getTeamCapabilities(TeamMemberRole.ADMIN);
    expect(capabilities.manageMembers).toBe(true);
    expect(capabilities.createTasks).toBe(true);
    expect(capabilities.assignAdminRole).toBe(false);
  });

  it('keeps viewers read-only', () => {
    const capabilities = getTeamCapabilities(TeamMemberRole.VIEWER);
    expect(capabilities.createTasks).toBe(false);
    expect(capabilities.createShares).toBe(false);
    expect(capabilities.updateAnyTask).toBe(false);
  });

  it('allows editors to update only tasks they created or own', () => {
    const task = {
      creatorMemberId: 'creator',
      assigneeMemberId: 'assignee',
    };
    expect(canEditTask(TeamMemberRole.EDITOR, 'creator', task)).toBe(true);
    expect(canEditTask(TeamMemberRole.EDITOR, 'assignee', task)).toBe(true);
    expect(canEditTask(TeamMemberRole.EDITOR, 'other', task)).toBe(false);
    expect(canEditTask(TeamMemberRole.ADMIN, 'other', task)).toBe(true);
  });

  it('normalizes unknown task statuses to todo', () => {
    expect(normalizeTaskStatus('done')).toBe(TeamTaskStatus.DONE);
    expect(normalizeTaskStatus('unknown')).toBe(TeamTaskStatus.TODO);
    expect(normalizeTaskStatus(null)).toBe(TeamTaskStatus.TODO);
  });
});

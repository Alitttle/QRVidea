import { TeamMemberRole, TeamTaskStatus } from './entities/team-collaboration.entity';

export interface TeamCapabilities {
  manageMembers: boolean;
  manageMemberRoles: boolean;
  assignAdminRole: boolean;
  createTasks: boolean;
  updateAnyTask: boolean;
  createShares: boolean;
  revokeAnyShare: boolean;
}

export function getTeamCapabilities(role: TeamMemberRole): TeamCapabilities {
  const manager =
    role === TeamMemberRole.OWNER || role === TeamMemberRole.ADMIN;
  const contributor = manager || role === TeamMemberRole.EDITOR;
  return {
    manageMembers: manager,
    manageMemberRoles: manager,
    assignAdminRole: role === TeamMemberRole.OWNER,
    createTasks: contributor,
    updateAnyTask: manager,
    createShares: contributor,
    revokeAnyShare: manager,
  };
}

export function canEditTask(
  role: TeamMemberRole,
  actorMemberId: string,
  task: {
    creatorMemberId: string | null;
    assigneeMemberId: string | null;
  },
): boolean {
  if (role === TeamMemberRole.OWNER || role === TeamMemberRole.ADMIN) {
    return true;
  }
  if (role !== TeamMemberRole.EDITOR) {
    return false;
  }
  return (
    task.creatorMemberId === actorMemberId ||
    task.assigneeMemberId === actorMemberId
  );
}

export function normalizeTaskStatus(value?: string | null): TeamTaskStatus {
  const statuses = Object.values(TeamTaskStatus);
  return statuses.includes(value as TeamTaskStatus)
    ? (value as TeamTaskStatus)
    : TeamTaskStatus.TODO;
}

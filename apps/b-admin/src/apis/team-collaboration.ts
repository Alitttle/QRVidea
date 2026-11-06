import { request } from '@/request';

export type TeamMemberRole = 'owner' | 'admin' | 'editor' | 'viewer';
export type TeamMemberStatus = 'active' | 'pending' | 'removed';
export type TeamTaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TeamTaskPriority = 'low' | 'normal' | 'high' | 'urgent';
export type TeamShareResourceType = 'material' | 'custom_page' | 'video';
export type TeamShareAccessLevel = 'view' | 'comment' | 'edit';

export interface TeamWorkspace {
  id: string;
  name: string;
  ownerUserId: string;
}

export interface TeamMember {
  id: string;
  workspaceId: string;
  memberRef: string;
  userId: string | null;
  childUserId: string | null;
  email: string | null;
  displayName: string;
  role: TeamMemberRole;
  status: TeamMemberStatus;
  invitedByMemberId: string | null;
  joinedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeamTask {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  status: TeamTaskStatus;
  priority: TeamTaskPriority;
  assigneeMemberId: string | null;
  creatorMemberId: string | null;
  dueAt: string | null;
  relatedType: string | null;
  relatedId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeamShare {
  id: string;
  workspaceId: string;
  resourceType: TeamShareResourceType;
  resourceId: string;
  resourceName: string;
  accessLevel: TeamShareAccessLevel;
  sharedByMemberId: string | null;
  note: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface TeamActivity {
  id: string;
  workspaceId: string;
  actorMemberId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  targetName: string;
  detail: string | null;
  createdAt: string;
}

export interface TeamNotification {
  id: string;
  workspaceId: string;
  recipientMemberId: string;
  type: string;
  title: string;
  body: string | null;
  relatedType: string | null;
  relatedId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface TeamCandidate {
  childUserId: string;
  displayName: string;
  email: string | null;
  userlevel: number | null;
  teamMemberId: string | null;
  teamRole: TeamMemberRole | null;
  status: TeamMemberStatus | null;
}

export interface TeamCapabilities {
  manageMembers: boolean;
  manageMemberRoles: boolean;
  assignAdminRole: boolean;
  createTasks: boolean;
  updateAnyTask: boolean;
  createShares: boolean;
  revokeAnyShare: boolean;
}

export interface TeamOverview {
  workspace: TeamWorkspace;
  me: TeamMember;
  capabilities: TeamCapabilities;
  members: TeamMember[];
  tasks: TeamTask[];
  shares: TeamShare[];
  activities: TeamActivity[];
  notifications: TeamNotification[];
  stats: {
    memberCount: number;
    pendingInviteCount: number;
    taskCount: number;
    doneTaskCount: number;
    shareCount: number;
    unreadNotificationCount: number;
    taskCounts: Record<TeamTaskStatus, number>;
  };
  candidates: TeamCandidate[];
}

export interface TeamResourceOption {
  type: TeamShareResourceType;
  id: string;
  name: string;
}

export const getTeamOverviewApi = () =>
  request.get<TeamOverview, void>('/team-collaboration/overview');

export const inviteTeamMemberApi = (data: {
  childUserId?: string;
  email?: string;
  displayName?: string;
  role: TeamMemberRole;
}) =>
  request.post<TeamMember, typeof data>(
    '/team-collaboration/members/invite',
    data
  );

export const updateTeamMemberRoleApi = (
  memberId: string,
  role: TeamMemberRole
) =>
  request.post<TeamMember, { role: TeamMemberRole }>(
    `/team-collaboration/members/${memberId}/role`,
    { role }
  );

export const removeTeamMemberApi = (memberId: string) =>
  request.post<{ id: string }, void>(
    `/team-collaboration/members/${memberId}/remove`,
    undefined
  );

export const createTeamTaskApi = (data: {
  title: string;
  description?: string;
  status?: TeamTaskStatus;
  priority?: TeamTaskPriority;
  assigneeMemberId?: string | null;
  dueAt?: string | null;
  relatedType?: string | null;
  relatedId?: string | null;
}) => request.post<TeamTask, typeof data>('/team-collaboration/tasks', data);

export const updateTeamTaskApi = (
  taskId: string,
  data: Partial<{
    title: string;
    description: string | null;
    status: TeamTaskStatus;
    priority: TeamTaskPriority;
    assigneeMemberId: string | null;
    dueAt: string | null;
  }>
) =>
  request.post<TeamTask, typeof data>(
    `/team-collaboration/tasks/${taskId}/update`,
    data
  );

export const deleteTeamTaskApi = (taskId: string) =>
  request.post<{ id: string }, void>(
    `/team-collaboration/tasks/${taskId}/delete`,
    undefined
  );

export const getTeamResourcesApi = () =>
  request.get<TeamResourceOption[], void>('/team-collaboration/resources');

export const createTeamShareApi = (data: {
  resourceType: TeamShareResourceType;
  resourceId: string;
  accessLevel: TeamShareAccessLevel;
  note?: string;
}) => request.post<TeamShare, typeof data>('/team-collaboration/shares', data);

export const revokeTeamShareApi = (shareId: string) =>
  request.post<{ id: string }, void>(
    `/team-collaboration/shares/${shareId}/revoke`,
    undefined
  );

export const markTeamNotificationReadApi = (notificationId?: string) =>
  request.post<{ updated: number }, { notificationId?: string }>(
    '/team-collaboration/notifications/read',
    notificationId ? { notificationId } : {}
  );

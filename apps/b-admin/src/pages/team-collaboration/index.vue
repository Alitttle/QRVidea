<template>
  <div class="team-collaboration-page">
    <secure-page-panel>
      <page-section-header :title="t('team_collaboration.title')" />

      <guest-access-panel v-if="!hasAuth" context="team" />

      <div v-if="!hasAuth" class="team-guest-preview">
        <article>
          <span aria-hidden="true">01</span>
          <h3>{{ t('team_collaboration.members_title') }}</h3>
          <p>{{ t('team_collaboration.members_description') }}</p>
        </article>
        <article>
          <span aria-hidden="true">02</span>
          <h3>{{ t('team_collaboration.tasks_title') }}</h3>
          <p>{{ t('team_collaboration.tasks_description') }}</p>
        </article>
        <article>
          <span aria-hidden="true">03</span>
          <h3>{{ t('team_collaboration.shares_title') }}</h3>
          <p>{{ t('team_collaboration.shares_description') }}</p>
        </article>
        <article>
          <span aria-hidden="true">04</span>
          <h3>{{ t('team_collaboration.activity_title') }}</h3>
          <p>{{ t('team_collaboration.activity_description') }}</p>
        </article>
      </div>

      <div v-else-if="loading" class="team-state" role="status">
        <span class="team-state__spinner" aria-hidden="true"></span>
        <span>{{ t('team_collaboration.loading') }}</span>
      </div>

      <div v-else-if="loadError" class="team-state team-state--error">
        <strong>{{ t('team_collaboration.load_failed') }}</strong>
        <p>{{ loadError }}</p>
        <cuplayer-button type="operate" @click="loadOverview">
          {{ t('team_collaboration.retry') }}
        </cuplayer-button>
      </div>

      <div v-else-if="overview" class="team-workspace">
        <section class="team-hero">
          <div class="team-hero__copy">
            <span class="team-eyebrow">
              {{ t('team_collaboration.eyebrow') }}
            </span>
            <h1>{{ overview.workspace.name }}</h1>
            <p>{{ t('team_collaboration.hero_description') }}</p>
            <div class="team-hero__meta">
              <span class="team-role-pill">
                {{ t(`team_collaboration.role_${overview.me.role}`) }}
              </span>
              <span>
                {{
                  t('team_collaboration.current_member', {
                    name: overview.me.displayName
                  })
                }}
              </span>
            </div>
          </div>
          <div class="team-hero__actions">
            <button
              type="button"
              class="team-notification-button"
              :aria-label="t('team_collaboration.notifications')"
              @click="showNotifications"
            >
              <span aria-hidden="true">◉</span>
              {{ t('team_collaboration.notifications') }}
              <strong v-if="overview.stats.unreadNotificationCount">
                {{ overview.stats.unreadNotificationCount }}
              </strong>
            </button>
            <button
              type="button"
              class="team-icon-button"
              :aria-label="t('team_collaboration.refresh')"
              :title="t('team_collaboration.refresh')"
              @click="loadOverview"
            >
              ↻
            </button>
          </div>
        </section>

        <section class="team-stats" :aria-label="t('team_collaboration.summary')">
          <article
            v-for="stat in statCards"
            :key="stat.key"
            class="team-stat-card"
          >
            <span>{{ stat.label }}</span>
            <strong>{{ stat.value }}</strong>
            <small>{{ stat.hint }}</small>
          </article>
        </section>

        <nav class="team-tabs" role="tablist">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab.key ? 'true' : 'false'"
            :class="{ 'is-active': activeTab === tab.key }"
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
            <span>{{ tab.count }}</span>
          </button>
        </nav>

        <section v-if="activeTab === 'members'" class="team-panel">
          <div class="team-panel__head">
            <div>
              <h2>{{ t('team_collaboration.members_title') }}</h2>
              <p>{{ t('team_collaboration.members_description') }}</p>
            </div>
            <cuplayer-button
              v-if="overview.capabilities.manageMembers"
              type="new"
              @click="openInviteDialog"
            >
              {{ t('team_collaboration.invite_member') }}
            </cuplayer-button>
          </div>

          <div class="team-member-list">
            <article
              v-for="member in overview.members"
              :key="member.id"
              class="team-member-row"
            >
              <div class="team-avatar" aria-hidden="true">
                {{ memberInitial(member.displayName) }}
              </div>
              <div class="team-member-row__identity">
                <div class="team-member-row__name">
                  <strong>{{ member.displayName }}</strong>
                  <span
                    v-if="member.id === overview.me.id"
                    class="team-mini-badge"
                  >
                    {{ t('team_collaboration.you') }}
                  </span>
                </div>
                <span>{{ member.email || t('team_collaboration.no_email') }}</span>
              </div>
              <div class="team-member-row__status">
                <span
                  class="team-status"
                  :class="`team-status--${member.status}`"
                >
                  {{ t(`team_collaboration.member_status_${member.status}`) }}
                </span>
              </div>
              <div class="team-member-row__role">
                <select
                  v-if="
                    canChangeRole(member) &&
                    overview.capabilities.manageMemberRoles
                  "
                  :value="member.role"
                  :aria-label="t('team_collaboration.member_role')"
                  @change="
                    changeMemberRole(
                      member,
                      $event
                    )
                  "
                >
                  <option
                    v-for="option in roleOptionsFor(member)"
                    :key="option.value"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </option>
                </select>
                <span v-else class="team-role-pill">
                  {{ t(`team_collaboration.role_${member.role}`) }}
                </span>
              </div>
              <button
                v-if="canRemoveMember(member)"
                type="button"
                class="team-text-button team-text-button--danger"
                @click="removeMember(member)"
              >
                {{ t('team_collaboration.remove') }}
              </button>
              <span v-else class="team-icon-spacer" aria-hidden="true"></span>
            </article>
          </div>
        </section>

        <section v-else-if="activeTab === 'tasks'" class="team-panel">
          <div class="team-panel__head">
            <div>
              <h2>{{ t('team_collaboration.tasks_title') }}</h2>
              <p>{{ t('team_collaboration.tasks_description') }}</p>
            </div>
            <cuplayer-button
              v-if="overview.capabilities.createTasks"
              type="new"
              @click="openTaskDialog"
            >
              {{ t('team_collaboration.create_task') }}
            </cuplayer-button>
          </div>

          <div class="team-task-board">
            <section
              v-for="column in taskColumns"
              :key="column.value"
              class="team-task-column"
            >
              <header>
                <span>{{ column.label }}</span>
                <strong>{{ tasksByStatus(column.value).length }}</strong>
              </header>
              <div class="team-task-column__body">
                <article
                  v-for="task in tasksByStatus(column.value)"
                  :key="task.id"
                  class="team-task-card"
                >
                  <div class="team-task-card__top">
                    <span
                      class="team-priority"
                      :class="`team-priority--${task.priority}`"
                    >
                      {{ t(`team_collaboration.priority_${task.priority}`) }}
                    </span>
                    <button
                      v-if="canDeleteTask(task)"
                      type="button"
                      :aria-label="t('team_collaboration.delete_task')"
                      :title="t('team_collaboration.delete_task')"
                      @click="deleteTask(task)"
                    >
                      ×
                    </button>
                  </div>
                  <h3>{{ task.title }}</h3>
                  <p v-if="task.description">{{ task.description }}</p>
                  <div class="team-task-card__meta">
                    <span>
                      {{ t('team_collaboration.assignee') }}:
                      {{ memberName(task.assigneeMemberId) }}
                    </span>
                    <span v-if="task.dueAt">
                      {{ t('team_collaboration.due') }}:
                      {{ formatDate(task.dueAt) }}
                    </span>
                  </div>
                  <select
                    v-if="canEditTask(task)"
                    class="team-task-status-select"
                    :value="task.status"
                    :aria-label="t('team_collaboration.task_status')"
                    @change="
                      updateTaskStatus(
                        task,
                        $event
                      )
                    "
                  >
                    <option
                      v-for="status in taskColumns"
                      :key="status.value"
                      :value="status.value"
                    >
                      {{ status.label }}
                    </option>
                  </select>
                </article>
                <div
                  v-if="tasksByStatus(column.value).length === 0"
                  class="team-column-empty"
                >
                  {{ t('team_collaboration.no_tasks') }}
                </div>
              </div>
            </section>
          </div>
        </section>

        <section v-else-if="activeTab === 'shares'" class="team-panel">
          <div class="team-panel__head">
            <div>
              <h2>{{ t('team_collaboration.shares_title') }}</h2>
              <p>{{ t('team_collaboration.shares_description') }}</p>
            </div>
            <cuplayer-button
              v-if="overview.capabilities.createShares"
              type="new"
              @click="openShareDialog"
            >
              {{ t('team_collaboration.share_content') }}
            </cuplayer-button>
          </div>

          <div v-if="overview.shares.length" class="team-share-grid">
            <article
              v-for="share in overview.shares"
              :key="share.id"
              class="team-share-card"
            >
              <div class="team-share-card__icon" aria-hidden="true">
                {{ resourceIcon(share.resourceType) }}
              </div>
              <div class="team-share-card__copy">
                <span class="team-resource-type">
                  {{ t(`team_collaboration.resource_${share.resourceType}`) }}
                </span>
                <h3>{{ share.resourceName }}</h3>
                <p v-if="share.note">{{ share.note }}</p>
                <div class="team-share-card__meta">
                  <span>
                    {{ t(`team_collaboration.access_${share.accessLevel}`) }}
                  </span>
                  <span>
                    {{ memberName(share.sharedByMemberId) }} ·
                    {{ formatDateTime(share.createdAt) }}
                  </span>
                </div>
              </div>
              <button
                v-if="canRevokeShare(share)"
                type="button"
                class="team-text-button team-text-button--danger"
                @click="revokeShare(share)"
              >
                {{ t('team_collaboration.revoke') }}
              </button>
            </article>
          </div>
          <div v-else class="team-empty-card">
            <strong>{{ t('team_collaboration.shares_empty') }}</strong>
            <p>{{ t('team_collaboration.shares_empty_hint') }}</p>
          </div>
        </section>

        <section v-else class="team-panel">
          <div class="team-panel__head">
            <div>
              <h2>{{ t('team_collaboration.activity_title') }}</h2>
              <p>{{ t('team_collaboration.activity_description') }}</p>
            </div>
            <button
              type="button"
              class="team-secondary-button"
              :disabled="!overview.stats.unreadNotificationCount"
              @click="markAllNotificationsRead"
            >
              {{ t('team_collaboration.mark_all_read') }}
            </button>
          </div>

          <div class="team-activity-layout">
            <section class="team-timeline">
              <article
                v-for="activity in overview.activities"
                :key="activity.id"
                class="team-timeline__item"
              >
                <span class="team-timeline__dot" aria-hidden="true"></span>
                <div>
                  <p>
                    <strong>{{ memberName(activity.actorMemberId) }}</strong>
                    {{ activityText(activity) }}
                  </p>
                  <small>{{ formatDateTime(activity.createdAt) }}</small>
                </div>
              </article>
              <div v-if="!overview.activities.length" class="team-column-empty">
                {{ t('team_collaboration.activity_empty') }}
              </div>
            </section>

            <aside class="team-notification-list">
              <h3>{{ t('team_collaboration.notifications') }}</h3>
              <button
                v-for="notice in overview.notifications"
                :key="notice.id"
                type="button"
                class="team-notification-item"
                :class="{ 'is-unread': !notice.readAt }"
                @click="markNotificationRead(notice)"
              >
                <span class="team-notification-item__dot"></span>
                <span>
                  <strong>{{ notificationText(notice) }}</strong>
                  <small>{{ formatDateTime(notice.createdAt) }}</small>
                </span>
              </button>
              <p v-if="!overview.notifications.length" class="team-column-empty">
                {{ t('team_collaboration.notifications_empty') }}
              </p>
            </aside>
          </div>
        </section>
      </div>
    </secure-page-panel>

    <transition name="team-dialog">
      <div
        v-if="inviteDialogOpen"
        class="team-dialog-root"
        @click.self="inviteDialogOpen = false"
      >
        <section
          class="team-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-invite-title"
        >
          <header>
            <div>
              <span>{{ t('team_collaboration.dialog_member_eyebrow') }}</span>
              <h2 id="team-invite-title">
                {{ t('team_collaboration.invite_member') }}
              </h2>
            </div>
            <button type="button" @click="inviteDialogOpen = false">×</button>
          </header>
          <div class="team-dialog__body">
            <div class="team-segmented">
              <button
                type="button"
                :class="{ 'is-active': inviteMode === 'candidate' }"
                @click="inviteMode = 'candidate'"
              >
                {{ t('team_collaboration.invite_existing') }}
              </button>
              <button
                type="button"
                :class="{ 'is-active': inviteMode === 'email' }"
                @click="inviteMode = 'email'"
              >
                {{ t('team_collaboration.invite_email') }}
              </button>
            </div>
            <label v-if="inviteMode === 'candidate'">
              <span>{{ t('team_collaboration.member_account') }}</span>
              <select v-model="inviteForm.childUserId">
                <option value="">
                  {{ t('team_collaboration.select_member') }}
                </option>
                <option
                  v-for="candidate in availableCandidates"
                  :key="candidate.childUserId"
                  :value="candidate.childUserId"
                >
                  {{ candidate.displayName }}
                  {{ candidate.email ? ` · ${candidate.email}` : '' }}
                </option>
              </select>
              <small v-if="!availableCandidates.length">
                {{ t('team_collaboration.no_candidates') }}
              </small>
            </label>
            <template v-else>
              <label>
                <span>{{ t('team_collaboration.member_email') }}</span>
                <input
                  v-model.trim="inviteForm.email"
                  type="email"
                  autocomplete="email"
                  :placeholder="t('team_collaboration.email_placeholder')"
                />
              </label>
              <label>
                <span>{{ t('team_collaboration.member_name') }}</span>
                <input
                  v-model.trim="inviteForm.displayName"
                  type="text"
                  :placeholder="t('team_collaboration.member_name_placeholder')"
                />
              </label>
            </template>
            <label>
              <span>{{ t('team_collaboration.member_role') }}</span>
              <select v-model="inviteForm.role">
                <option
                  v-for="option in inviteRoleOptions"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ option.label }}
                </option>
              </select>
            </label>
          </div>
          <footer>
            <button type="button" @click="inviteDialogOpen = false">
              {{ t('team_collaboration.cancel') }}
            </button>
            <cuplayer-button
              type="new"
              :loading="busy"
              :disabled="busy"
              @click="submitInvite"
            >
              {{ t('team_collaboration.confirm_invite') }}
            </cuplayer-button>
          </footer>
        </section>
      </div>
    </transition>

    <transition name="team-dialog">
      <div
        v-if="taskDialogOpen"
        class="team-dialog-root"
        @click.self="taskDialogOpen = false"
      >
        <section
          class="team-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-task-title"
        >
          <header>
            <div>
              <span>{{ t('team_collaboration.dialog_task_eyebrow') }}</span>
              <h2 id="team-task-title">
                {{ t('team_collaboration.create_task') }}
              </h2>
            </div>
            <button type="button" @click="taskDialogOpen = false">×</button>
          </header>
          <div class="team-dialog__body">
            <label>
              <span>{{ t('team_collaboration.task_name') }}</span>
              <input
                v-model.trim="taskForm.title"
                type="text"
                maxlength="200"
                :placeholder="t('team_collaboration.task_name_placeholder')"
              />
            </label>
            <label>
              <span>{{ t('team_collaboration.task_description') }}</span>
              <textarea
                v-model.trim="taskForm.description"
                maxlength="4000"
                :placeholder="t('team_collaboration.task_description_placeholder')"
              ></textarea>
            </label>
            <div class="team-form-grid">
              <label>
                <span>{{ t('team_collaboration.task_status') }}</span>
                <select v-model="taskForm.status">
                  <option
                    v-for="status in taskColumns"
                    :key="status.value"
                    :value="status.value"
                  >
                    {{ status.label }}
                  </option>
                </select>
              </label>
              <label>
                <span>{{ t('team_collaboration.priority') }}</span>
                <select v-model="taskForm.priority">
                  <option
                    v-for="priority in priorityOptions"
                    :key="priority.value"
                    :value="priority.value"
                  >
                    {{ priority.label }}
                  </option>
                </select>
              </label>
              <label>
                <span>{{ t('team_collaboration.assignee') }}</span>
                <select v-model="taskForm.assigneeMemberId">
                  <option
                    v-for="member in activeMembers"
                    :key="member.id"
                    :value="member.id"
                  >
                    {{ member.displayName }}
                  </option>
                </select>
              </label>
              <label>
                <span>{{ t('team_collaboration.due') }}</span>
                <input v-model="taskForm.dueAt" type="date" />
              </label>
            </div>
          </div>
          <footer>
            <button type="button" @click="taskDialogOpen = false">
              {{ t('team_collaboration.cancel') }}
            </button>
            <cuplayer-button
              type="new"
              :loading="busy"
              :disabled="busy"
              @click="submitTask"
            >
              {{ t('team_collaboration.confirm_create') }}
            </cuplayer-button>
          </footer>
        </section>
      </div>
    </transition>

    <transition name="team-dialog">
      <div
        v-if="shareDialogOpen"
        class="team-dialog-root"
        @click.self="shareDialogOpen = false"
      >
        <section
          class="team-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="team-share-title"
        >
          <header>
            <div>
              <span>{{ t('team_collaboration.dialog_share_eyebrow') }}</span>
              <h2 id="team-share-title">
                {{ t('team_collaboration.share_content') }}
              </h2>
            </div>
            <button type="button" @click="shareDialogOpen = false">×</button>
          </header>
          <div class="team-dialog__body">
            <label>
              <span>{{ t('team_collaboration.resource_type') }}</span>
              <select v-model="shareForm.resourceType" @change="resetShareResource">
                <option value="material">
                  {{ t('team_collaboration.resource_material') }}
                </option>
                <option value="video">
                  {{ t('team_collaboration.resource_video') }}
                </option>
                <option value="custom_page">
                  {{ t('team_collaboration.resource_custom_page') }}
                </option>
              </select>
            </label>
            <label>
              <span>{{ t('team_collaboration.resource') }}</span>
              <select v-model="shareForm.resourceId">
                <option value="">
                  {{ t('team_collaboration.select_resource') }}
                </option>
                <option
                  v-for="resource in filteredResources"
                  :key="`${resource.type}:${resource.id}`"
                  :value="resource.id"
                >
                  {{ resource.name }}
                </option>
              </select>
              <small v-if="!resourceLoading && !filteredResources.length">
                {{ t('team_collaboration.no_resources') }}
              </small>
            </label>
            <label>
              <span>{{ t('team_collaboration.access_level') }}</span>
              <select v-model="shareForm.accessLevel">
                <option value="view">
                  {{ t('team_collaboration.access_view') }}
                </option>
                <option value="comment">
                  {{ t('team_collaboration.access_comment') }}
                </option>
                <option value="edit">
                  {{ t('team_collaboration.access_edit') }}
                </option>
              </select>
            </label>
            <label>
              <span>{{ t('team_collaboration.share_note') }}</span>
              <textarea
                v-model.trim="shareForm.note"
                maxlength="500"
                :placeholder="t('team_collaboration.share_note_placeholder')"
              ></textarea>
            </label>
          </div>
          <footer>
            <button type="button" @click="shareDialogOpen = false">
              {{ t('team_collaboration.cancel') }}
            </button>
            <cuplayer-button
              type="new"
              :loading="busy"
              :disabled="busy || resourceLoading"
              @click="submitShare"
            >
              {{ t('team_collaboration.confirm_share') }}
            </cuplayer-button>
          </footer>
        </section>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import CuplayerButton from '@/components/base-components/cuplayer-button.vue';
import PageSectionHeader from '@/components/page-section-header.vue';
import SecurePagePanel from '@/components/secure-page-panel.vue';
import { useI18n } from '@/intl/i18n';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { getStoredAuthToken } from '@/utils/auth-session';
import GuestAccessPanel from '@/components/guest-access-panel.vue';
import {
  createTeamShareApi,
  createTeamTaskApi,
  deleteTeamTaskApi,
  getTeamOverviewApi,
  getTeamResourcesApi,
  inviteTeamMemberApi,
  markTeamNotificationReadApi,
  removeTeamMemberApi,
  revokeTeamShareApi,
  type TeamActivity,
  type TeamMember,
  type TeamMemberRole,
  type TeamNotification,
  type TeamOverview,
  type TeamResourceOption,
  type TeamShare,
  type TeamShareAccessLevel,
  type TeamShareResourceType,
  type TeamTask,
  type TeamTaskPriority,
  type TeamTaskStatus,
  updateTeamMemberRoleApi,
  updateTeamTaskApi
} from '@/apis/team-collaboration';

type TeamTab = 'members' | 'tasks' | 'shares' | 'activity';
type InviteMode = 'candidate' | 'email';

const { t, currentLang } = useI18n();
const hasAuth = ref(Boolean(getStoredAuthToken()));
const loading = ref(true);
const busy = ref(false);
const resourceLoading = ref(false);
const loadError = ref('');
const overview = ref<TeamOverview | null>(null);
const activeTab = ref<TeamTab>('members');
const inviteDialogOpen = ref(false);
const taskDialogOpen = ref(false);
const shareDialogOpen = ref(false);
const inviteMode = ref<InviteMode>('candidate');
const resources = ref<TeamResourceOption[]>([]);

const inviteForm = reactive({
  childUserId: '',
  email: '',
  displayName: '',
  role: 'editor' as TeamMemberRole
});

const taskForm = reactive({
  title: '',
  description: '',
  status: 'todo' as TeamTaskStatus,
  priority: 'normal' as TeamTaskPriority,
  assigneeMemberId: '',
  dueAt: ''
});

const shareForm = reactive({
  resourceType: 'material' as TeamShareResourceType,
  resourceId: '',
  accessLevel: 'view' as TeamShareAccessLevel,
  note: ''
});

const activeMembers = computed(
  () => overview.value?.members.filter((member) => member.status === 'active') || []
);

const availableCandidates = computed(
  () =>
    overview.value?.candidates.filter(
      (candidate) => !candidate.teamMemberId || candidate.status === 'removed'
    ) || []
);

const filteredResources = computed(
  () =>
    resources.value.filter(
      (resource) => resource.type === shareForm.resourceType
    ) || []
);

const roleOptions = computed(() => {
  const options: Array<{ value: TeamMemberRole; label: string }> = [
    { value: 'editor', label: t('team_collaboration.role_editor') },
    { value: 'viewer', label: t('team_collaboration.role_viewer') }
  ];
  if (overview.value?.capabilities.assignAdminRole) {
    options.unshift({
      value: 'admin',
      label: t('team_collaboration.role_admin')
    });
  }
  return options;
});

const inviteRoleOptions = computed(() => roleOptions.value);

const taskColumns = computed<
  Array<{ value: TeamTaskStatus; label: string }>
>(() => [
  { value: 'todo', label: t('team_collaboration.status_todo') },
  { value: 'in_progress', label: t('team_collaboration.status_in_progress') },
  { value: 'review', label: t('team_collaboration.status_review') },
  { value: 'done', label: t('team_collaboration.status_done') }
]);

const priorityOptions = computed<
  Array<{ value: TeamTaskPriority; label: string }>
>(() => [
  { value: 'low', label: t('team_collaboration.priority_low') },
  { value: 'normal', label: t('team_collaboration.priority_normal') },
  { value: 'high', label: t('team_collaboration.priority_high') },
  { value: 'urgent', label: t('team_collaboration.priority_urgent') }
]);

const statCards = computed(() => {
  const stats = overview.value?.stats;
  if (!stats) return [];
  return [
    {
      key: 'members',
      label: t('team_collaboration.stat_members'),
      value: stats.memberCount,
      hint: t('team_collaboration.stat_members_hint', {
        count: stats.pendingInviteCount
      })
    },
    {
      key: 'tasks',
      label: t('team_collaboration.stat_tasks'),
      value: stats.taskCount,
      hint: t('team_collaboration.stat_tasks_hint', {
        count: stats.taskCounts.in_progress || 0
      })
    },
    {
      key: 'done',
      label: t('team_collaboration.stat_done'),
      value: stats.doneTaskCount,
      hint: t('team_collaboration.stat_done_hint')
    },
    {
      key: 'shares',
      label: t('team_collaboration.stat_shares'),
      value: stats.shareCount,
      hint: t('team_collaboration.stat_shares_hint')
    }
  ];
});

const tabs = computed(() => [
  {
    key: 'members' as TeamTab,
    label: t('team_collaboration.tab_members'),
    count: overview.value?.members.length || 0
  },
  {
    key: 'tasks' as TeamTab,
    label: t('team_collaboration.tab_tasks'),
    count: overview.value?.tasks.length || 0
  },
  {
    key: 'shares' as TeamTab,
    label: t('team_collaboration.tab_shares'),
    count: overview.value?.shares.length || 0
  },
  {
    key: 'activity' as TeamTab,
    label: t('team_collaboration.tab_activity'),
    count: overview.value?.stats.unreadNotificationCount || 0
  }
]);

function dateLocale(): string {
  return currentLang.value.replace('_', '-');
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(dateLocale(), {
    month: 'short',
    day: 'numeric'
  }).format(date);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(dateLocale(), {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

function memberInitial(name: string): string {
  return (name || 'Q').trim().charAt(0).toUpperCase();
}

function memberName(memberId: string | null): string {
  if (!memberId) return t('team_collaboration.unassigned');
  return (
    overview.value?.members.find((member) => member.id === memberId)
      ?.displayName || t('team_collaboration.unknown_member')
  );
}

function tasksByStatus(status: TeamTaskStatus): TeamTask[] {
  return (
    overview.value?.tasks.filter((task) => task.status === status) || []
  );
}

function canEditTask(task: TeamTask): boolean {
  if (!overview.value) return false;
  if (overview.value.capabilities.updateAnyTask) return true;
  return (
    overview.value.me.role === 'editor' &&
    (task.creatorMemberId === overview.value.me.id ||
      task.assigneeMemberId === overview.value.me.id)
  );
}

function canDeleteTask(task: TeamTask): boolean {
  if (!overview.value) return false;
  return (
    overview.value.capabilities.updateAnyTask ||
    task.creatorMemberId === overview.value.me.id
  );
}

function canChangeRole(member: TeamMember): boolean {
  if (!overview.value || member.role === 'owner') return false;
  if (overview.value.me.role === 'owner') return true;
  return overview.value.me.role === 'admin' && member.role !== 'admin';
}

function roleOptionsFor(member: TeamMember) {
  void member;
  return roleOptions.value;
}

function canRemoveMember(member: TeamMember): boolean {
  if (!overview.value) return false;
  if (member.role === 'owner' || member.id === overview.value.me.id) {
    return false;
  }
  return canChangeRole(member);
}

function canRevokeShare(share: TeamShare): boolean {
  return Boolean(
    overview.value &&
      (overview.value.capabilities.revokeAnyShare ||
        share.sharedByMemberId === overview.value.me.id)
  );
}

function resourceIcon(type: TeamShareResourceType): string {
  return type === 'video' ? '▶' : type === 'custom_page' ? '⌘' : '◇';
}

function activityText(activity: TeamActivity): string {
  const key = `team_collaboration.activity_${activity.action}`;
  const translated = t(key, { name: activity.targetName });
  if (translated !== key) return translated;
  return activity.targetName;
}

function notificationText(notice: TeamNotification): string {
  const key = `team_collaboration.notice_${notice.type}`;
  const translated = t(key, { name: notice.title });
  return translated !== key ? translated : notice.title;
}

async function loadOverview() {
  loading.value = true;
  loadError.value = '';
  try {
    overview.value = await getTeamOverviewApi();
  } catch (error) {
    loadError.value =
      error instanceof Error
        ? error.message
        : t('team_collaboration.load_failed');
  } finally {
    loading.value = false;
  }
}

function openInviteDialog() {
  inviteMode.value = availableCandidates.value.length ? 'candidate' : 'email';
  inviteForm.childUserId = '';
  inviteForm.email = '';
  inviteForm.displayName = '';
  inviteForm.role = 'editor';
  inviteDialogOpen.value = true;
}

async function submitInvite() {
  if (
    (inviteMode.value === 'candidate' && !inviteForm.childUserId) ||
    (inviteMode.value === 'email' && !inviteForm.email)
  ) {
    Toast.error(t('team_collaboration.invite_required'));
    return;
  }
  busy.value = true;
  try {
    await inviteTeamMemberApi({
      ...(inviteMode.value === 'candidate'
        ? { childUserId: inviteForm.childUserId }
        : {
            email: inviteForm.email,
            displayName: inviteForm.displayName
          }),
      role: inviteForm.role
    });
    inviteDialogOpen.value = false;
    Toast.success(t('team_collaboration.invite_success'));
    await loadOverview();
  } catch (error) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('team_collaboration.operation_failed')
    );
  } finally {
    busy.value = false;
  }
}

async function changeMemberRole(member: TeamMember, event: Event) {
  busy.value = true;
  try {
    const role = (event.target as HTMLSelectElement).value as TeamMemberRole;
    await updateTeamMemberRoleApi(member.id, role);
    Toast.success(t('team_collaboration.role_updated'));
    await loadOverview();
  } catch (error) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('team_collaboration.operation_failed')
    );
  } finally {
    busy.value = false;
  }
}

async function removeMember(member: TeamMember) {
  if (!window.confirm(t('team_collaboration.remove_confirm', { name: member.displayName }))) {
    return;
  }
  busy.value = true;
  try {
    await removeTeamMemberApi(member.id);
    Toast.success(t('team_collaboration.member_removed'));
    await loadOverview();
  } catch (error) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('team_collaboration.operation_failed')
    );
  } finally {
    busy.value = false;
  }
}

function openTaskDialog() {
  taskForm.title = '';
  taskForm.description = '';
  taskForm.status = 'todo';
  taskForm.priority = 'normal';
  taskForm.assigneeMemberId = overview.value?.me.id || '';
  taskForm.dueAt = '';
  taskDialogOpen.value = true;
}

async function submitTask() {
  if (!taskForm.title.trim()) {
    Toast.error(t('team_collaboration.task_required'));
    return;
  }
  busy.value = true;
  try {
    await createTeamTaskApi({
      title: taskForm.title,
      description: taskForm.description || undefined,
      status: taskForm.status,
      priority: taskForm.priority,
      assigneeMemberId: taskForm.assigneeMemberId || undefined,
      dueAt: taskForm.dueAt || null
    });
    taskDialogOpen.value = false;
    Toast.success(t('team_collaboration.task_created'));
    await loadOverview();
  } catch (error) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('team_collaboration.operation_failed')
    );
  } finally {
    busy.value = false;
  }
}

async function updateTaskStatus(task: TeamTask, event: Event) {
  busy.value = true;
  try {
    const status = (event.target as HTMLSelectElement).value as TeamTaskStatus;
    await updateTeamTaskApi(task.id, { status });
    await loadOverview();
    Toast.success(t('team_collaboration.task_updated'));
  } catch (error) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('team_collaboration.operation_failed')
    );
  } finally {
    busy.value = false;
  }
}

async function deleteTask(task: TeamTask) {
  if (!window.confirm(t('team_collaboration.delete_task_confirm', { name: task.title }))) {
    return;
  }
  busy.value = true;
  try {
    await deleteTeamTaskApi(task.id);
    Toast.success(t('team_collaboration.task_deleted'));
    await loadOverview();
  } catch (error) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('team_collaboration.operation_failed')
    );
  } finally {
    busy.value = false;
  }
}

async function openShareDialog() {
  shareForm.resourceType = 'material';
  shareForm.resourceId = '';
  shareForm.accessLevel = 'view';
  shareForm.note = '';
  shareDialogOpen.value = true;
  resourceLoading.value = true;
  try {
    resources.value = await getTeamResourcesApi();
    const first = resources.value.find(
      (resource) => resource.type === shareForm.resourceType
    );
    shareForm.resourceId = first?.id || '';
  } catch (error) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('team_collaboration.operation_failed')
    );
  } finally {
    resourceLoading.value = false;
  }
}

function resetShareResource() {
  shareForm.resourceId = filteredResources.value[0]?.id || '';
}

async function submitShare() {
  if (!shareForm.resourceId) {
    Toast.error(t('team_collaboration.resource_required'));
    return;
  }
  busy.value = true;
  try {
    await createTeamShareApi({
      resourceType: shareForm.resourceType,
      resourceId: shareForm.resourceId,
      accessLevel: shareForm.accessLevel,
      note: shareForm.note || undefined
    });
    shareDialogOpen.value = false;
    Toast.success(t('team_collaboration.share_success'));
    await loadOverview();
  } catch (error) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('team_collaboration.operation_failed')
    );
  } finally {
    busy.value = false;
  }
}

async function revokeShare(share: TeamShare) {
  busy.value = true;
  try {
    await revokeTeamShareApi(share.id);
    Toast.success(t('team_collaboration.revoke_success'));
    await loadOverview();
  } catch (error) {
    Toast.error(
      error instanceof Error
        ? error.message
        : t('team_collaboration.operation_failed')
    );
  } finally {
    busy.value = false;
  }
}

async function markNotificationRead(notice: TeamNotification) {
  if (notice.readAt) return;
  try {
    await markTeamNotificationReadApi(notice.id);
    await loadOverview();
  } catch {
    Toast.error(t('team_collaboration.operation_failed'));
  }
}

async function markAllNotificationsRead() {
  try {
    await markTeamNotificationReadApi();
    await loadOverview();
    Toast.success(t('team_collaboration.notifications_read'));
  } catch {
    Toast.error(t('team_collaboration.operation_failed'));
  }
}

function showNotifications() {
  activeTab.value = 'activity';
}

onMounted(() => {
  if (hasAuth.value) {
    void loadOverview();
  } else {
    loading.value = false;
  }
});
</script>

<style scoped lang="scss">
.team-collaboration-page {
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 0;
  height: 100%;
  flex-direction: column;
}

.team-collaboration-page :deep(.secure-page-panel) {
  flex: 1 1 auto;
  min-height: 0;
  padding: 18px 20px 34px;
  border-color: #CFE7E0;
  background:
    radial-gradient(circle at 92% 2%, rgb(15 118 110 / 15%), transparent 30%),
    radial-gradient(circle at 4% 96%, rgb(124 58 237 / 9%), transparent 28%),
    radial-gradient(circle at 88% 82%, rgb(37 99 235 / 8%), transparent 26%),
    linear-gradient(150deg, #ECF8F4 0%, #EEF6FF 52%, #F8F2FA 100%);
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  -webkit-overflow-scrolling: touch;
}

.team-workspace {
  display: flex;
  flex: 0 0 auto;
  min-width: 0;
  min-height: min-content;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 64px;
}

.team-login-required {
  display: flex;
  flex: 1;
  min-height: 360px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  margin: 16px 2px 8px;
  padding: 44px 28px;
  border: 1px solid #D6EAE4;
  border-radius: 20px;
  background:
    radial-gradient(circle at 88% 8%, rgb(20 184 166 / 13%), transparent 34%),
    radial-gradient(circle at 8% 95%, rgb(99 102 241 / 8%), transparent 34%),
    linear-gradient(145deg, #F7FCFA, #F1F7FF);
  text-align: center;
}

.team-guest-preview {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin: 2px 2px 32px;
}

.team-guest-preview article {
  min-height: 150px;
  padding: 18px;
  border: 1px solid #d8ebe5;
  border-radius: 15px;
  background: rgb(255 255 255 / 78%);
  box-shadow: 0 10px 28px rgb(15 118 110 / 5%);
}

.team-guest-preview article > span {
  color: #0f766e;
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.1em;
}

.team-guest-preview h3 {
  margin: 14px 0 0;
  color: #172554;
  font-size: 15px;
}

.team-guest-preview p {
  margin: 8px 0 0;
  color: #64748b;
  font-size: 11px;
  line-height: 1.65;
}

.team-login-required__icon {
  display: inline-flex;
  width: 54px;
  height: 54px;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  border-radius: 17px;
  background: linear-gradient(135deg, #0F766E, #2DAE9E);
  box-shadow: 0 14px 30px rgb(15 118 110 / 18%);
  color: #FFFFFF;
  font-size: 22px;
  font-weight: 800;
}

.team-login-required__eyebrow {
  color: #0F766E;
  font-size: 9px;
  font-weight: 760;
  letter-spacing: 0.14em;
}

.team-login-required h2 {
  margin: 9px 0 0;
  color: #172554;
  font-size: 24px;
}

.team-login-required p {
  max-width: 480px;
  margin: 10px 0 0;
  color: #64748B;
  font-size: 12px;
  line-height: 1.75;
}

.team-login-required__action {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 9px;
  margin-top: 20px;
  padding: 0 20px;
  border-radius: 11px;
  background: #0F766E;
  box-shadow: 0 10px 24px rgb(15 118 110 / 16%);
  color: #FFFFFF;
  font-size: 12px;
  font-weight: 680;
  text-decoration: none;
}

.team-login-required__action:hover {
  background: #115E59;
  color: #FFFFFF;
}

.team-state {
  display: flex;
  min-height: 320px;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #64748b;
}

.team-state--error {
  flex-direction: column;
  color: #b42318;
}

.team-state__spinner {
  width: 20px;
  height: 20px;
  border: 2px solid #d1fae5;
  border-top-color: #0f766e;
  border-radius: 50%;
  animation: team-spin 0.8s linear infinite;
}

@keyframes team-spin {
  to {
    transform: rotate(360deg);
  }
}

.team-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding: 22px 24px;
  border: 1px solid #D2EAE2;
  border-radius: 18px;
  background:
    radial-gradient(circle at 90% 5%, rgb(15 118 110 / 19%), transparent 31%),
    radial-gradient(circle at 8% 100%, rgb(124 58 237 / 10%), transparent 30%),
    radial-gradient(circle at 72% 105%, rgb(217 119 6 / 10%), transparent 25%),
    linear-gradient(135deg, #EDF9F5, #F7FBFF 58%, #FFF5EB);
}

.team-hero__copy h1 {
  margin: 5px 0 7px;
  color: #172554;
  font-size: 25px;
  line-height: 1.2;
}

.team-hero__copy p {
  max-width: 700px;
  margin: 0;
  color: #64748b;
  font-size: 12px;
  line-height: 1.7;
}

.team-eyebrow,
.team-dialog header span {
  color: #0f766e;
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.14em;
}

.team-hero__meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  color: #64748b;
  font-size: 11px;
}

.team-role-pill,
.team-mini-badge {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 9px;
  border: 1px solid #cceee5;
  border-radius: 999px;
  background: #eefbf6;
  color: #0f766e;
  font-size: 10px;
  font-weight: 650;
}

.team-mini-badge {
  min-height: 20px;
  padding: 0 7px;
  background: #f0fdfa;
}

.team-hero__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.team-notification-button,
.team-icon-button,
.team-secondary-button {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 13px;
  border: 1px solid #d8ebe6;
  border-radius: 10px;
  background: rgb(255 255 255 / 82%);
  color: #35534d;
  font-family: inherit;
  font-size: 11px;
  cursor: pointer;
}

.team-notification-button:hover,
.team-icon-button:hover,
.team-secondary-button:hover {
  border-color: #76c9b9;
  color: #0f766e;
}

.team-notification-button strong {
  display: inline-flex;
  min-width: 18px;
  height: 18px;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  border-radius: 999px;
  background: #d97706;
  color: #fff;
  font-size: 9px;
}

.team-icon-button {
  width: 36px;
  padding: 0;
  font-size: 17px;
}

.team-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.team-stat-card {
  --team-stat-accent: #0f766e;
  --team-stat-soft: #DFF5EE;
  position: relative;
  overflow: hidden;
  padding: 15px 16px;
  border: 1px solid color-mix(in srgb, var(--team-stat-accent) 18%, white);
  border-radius: 14px;
  background:
    radial-gradient(circle at 100% 0%, var(--team-stat-soft), transparent 48%),
    linear-gradient(145deg, #FBFEFC, #F2F9F7);
}

.team-stat-card::after {
  position: absolute;
  right: -26px;
  bottom: -42px;
  width: 92px;
  height: 92px;
  border-radius: 50%;
  background: var(--team-stat-soft);
  opacity: 0.75;
  content: '';
  pointer-events: none;
}

.team-stat-card:nth-child(1) {
  --team-stat-accent: #0f766e;
  --team-stat-soft: #DDF4EC;
}

.team-stat-card:nth-child(2) {
  --team-stat-accent: #2563eb;
  --team-stat-soft: #E6F0FF;
}

.team-stat-card:nth-child(3) {
  --team-stat-accent: #d97706;
  --team-stat-soft: #FFEBD3;
}

.team-stat-card:nth-child(4) {
  --team-stat-accent: #7c3aed;
  --team-stat-soft: #EEE8FF;
}

.team-stat-card span {
  color: #64748b;
  font-size: 11px;
}

.team-stat-card strong {
  display: block;
  margin: 5px 0 3px;
  color: var(--team-stat-accent);
  font-size: 25px;
  line-height: 1;
}

.team-stat-card small {
  color: #94a3b8;
  font-size: 9px;
}

.team-tabs {
  display: flex;
  gap: 5px;
  padding: 5px;
  border: 1px solid #e6f2ef;
  border-radius: 13px;
  background:
    linear-gradient(90deg, #EEF8F5, #F1F5FF 62%, #F8F1FA);
}

.team-tabs button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 18px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #64748b;
  font-family: inherit;
  font-size: 11px;
  font-weight: 620;
  cursor: pointer;
}

.team-tabs button span {
  display: inline-flex;
  min-width: 18px;
  height: 18px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: #e2e8f0;
  color: #64748b;
  font-size: 9px;
}

.team-tabs button.is-active {
  background: #fff;
  box-shadow: 0 2px 8px rgb(15 118 110 / 9%);
  color: #0f766e;
}

.team-tabs button.is-active span {
  background: #d9f5ed;
  color: #0f766e;
}

.team-panel {
  min-width: 0;
  padding: 18px;
  border: 1px solid #DDEFEA;
  border-radius: 16px;
  background:
    radial-gradient(circle at 100% 0, rgb(15 118 110 / 8%), transparent 28%),
    radial-gradient(circle at 0 100%, rgb(37 99 235 / 5%), transparent 25%),
    linear-gradient(145deg, #FCFFFD, #F5FAFF);
}

.team-panel__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 16px;
}

.team-panel__head h2 {
  margin: 0;
  color: #172554;
  font-size: 17px;
}

.team-panel__head p {
  margin: 5px 0 0;
  color: #64748b;
  font-size: 10px;
  line-height: 1.6;
}

.team-member-list {
  display: flex;
  flex-direction: column;
}

.team-member-row {
  display: grid;
  grid-template-columns: 38px minmax(160px, 1fr) 100px 130px 56px;
  align-items: center;
  gap: 12px;
  padding: 13px 4px;
  border-top: 1px solid #edf3f1;
}

.team-member-row:first-child {
  border-top: 0;
}

.team-avatar {
  display: flex;
  width: 36px;
  height: 36px;
  align-items: center;
  justify-content: center;
  border-radius: 11px;
  background: linear-gradient(135deg, #0f766e, #3f9d8f);
  color: #fff;
  font-size: 13px;
  font-weight: 750;
}

.team-member-row__identity,
.team-member-row__identity > div {
  display: flex;
  min-width: 0;
}

.team-member-row__identity {
  flex-direction: column;
  gap: 3px;
}

.team-member-row__identity > div {
  align-items: center;
  gap: 7px;
}

.team-member-row__identity strong {
  overflow: hidden;
  color: #24364b;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-member-row__identity > span {
  overflow: hidden;
  color: #82909f;
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-status {
  display: inline-flex;
  padding: 4px 8px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 9px;
}

.team-status--active {
  background: #e9f9f2;
  color: #0f766e;
}

.team-status--pending {
  background: #fff7e7;
  color: #b45309;
}

.team-member-row__role select,
.team-task-status-select,
.team-dialog select,
.team-dialog input,
.team-dialog textarea {
  width: 100%;
  border: 1px solid #dbe7e3;
  border-radius: 8px;
  background: #fff;
  color: #334155;
  font-family: inherit;
  font-size: 11px;
  outline: none;
}

.team-member-row__role select,
.team-task-status-select {
  min-height: 30px;
  padding: 0 8px;
}

.team-text-button {
  padding: 5px 0;
  border: 0;
  background: transparent;
  color: #0f766e;
  font-family: inherit;
  font-size: 10px;
  cursor: pointer;
}

.team-text-button--danger {
  color: #c2414b;
}

.team-icon-spacer {
  width: 1px;
}

.team-task-board {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.team-task-column {
  min-width: 0;
  padding: 10px;
  border-radius: 12px;
  background: #f6faf9;
}

.team-task-column > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 2px 10px;
  color: #42546a;
  font-size: 10px;
  font-weight: 670;
}

.team-task-column > header strong {
  display: inline-flex;
  min-width: 20px;
  height: 20px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: #e2e8f0;
  color: #64748b;
  font-size: 9px;
}

.team-task-column__body {
  display: flex;
  min-height: 110px;
  flex-direction: column;
  gap: 8px;
}

.team-task-card {
  padding: 11px;
  border: 1px solid #e5eeeb;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 2px 8px rgb(15 23 42 / 3%);
}

.team-task-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.team-task-card__top button {
  border: 0;
  background: transparent;
  color: #94a3b8;
  font-size: 16px;
  cursor: pointer;
}

.team-priority {
  display: inline-flex;
  padding: 3px 7px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 8px;
}

.team-priority--high {
  background: #fff4e5;
  color: #b45309;
}

.team-priority--urgent {
  background: #fff0f0;
  color: #c2414b;
}

.team-task-card h3 {
  margin: 8px 0 5px;
  color: #25364d;
  font-size: 12px;
  line-height: 1.45;
}

.team-task-card p {
  display: -webkit-box;
  overflow: hidden;
  margin: 0 0 8px;
  color: #7b8796;
  font-size: 10px;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.team-task-card__meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-bottom: 8px;
  color: #82909f;
  font-size: 9px;
}

.team-column-empty {
  padding: 16px 8px;
  color: #9aa6b2;
  font-size: 10px;
  text-align: center;
}

.team-share-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.team-share-card {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  align-items: start;
  gap: 12px;
  padding: 15px;
  border: 1px solid #e6f2ef;
  border-radius: 13px;
  background: linear-gradient(135deg, #fbfefd, #fff);
}

.team-share-card__icon {
  display: flex;
  width: 40px;
  height: 40px;
  align-items: center;
  justify-content: center;
  border-radius: 11px;
  background: #eaf8f4;
  color: #0f766e;
  font-size: 18px;
}

.team-resource-type {
  color: #0f766e;
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.team-share-card h3 {
  margin: 5px 0;
  color: #25364d;
  font-size: 13px;
}

.team-share-card p {
  margin: 0 0 7px;
  color: #64748b;
  font-size: 10px;
  line-height: 1.55;
}

.team-share-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  color: #8b98a7;
  font-size: 9px;
}

.team-empty-card {
  padding: 38px 20px;
  border: 1px dashed #cfe3de;
  border-radius: 13px;
  background: #fbfefd;
  text-align: center;
}

.team-empty-card strong {
  color: #334155;
  font-size: 13px;
}

.team-empty-card p {
  margin: 6px 0 0;
  color: #82909f;
  font-size: 10px;
}

.team-activity-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(260px, 0.8fr);
  gap: 22px;
}

.team-timeline {
  position: relative;
  padding-left: 4px;
}

.team-timeline__item {
  position: relative;
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr);
  gap: 10px;
  padding: 0 0 18px;
}

.team-timeline__item::before {
  position: absolute;
  top: 12px;
  bottom: -2px;
  left: 5px;
  width: 1px;
  background: #dceee9;
  content: '';
}

.team-timeline__item:last-child::before {
  display: none;
}

.team-timeline__dot {
  z-index: 1;
  width: 9px;
  height: 9px;
  margin-top: 4px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #0f766e;
  box-shadow: 0 0 0 2px #cceee5;
}

.team-timeline__item p {
  margin: 0;
  color: #536171;
  font-size: 11px;
  line-height: 1.6;
}

.team-timeline__item p strong {
  color: #25364d;
}

.team-timeline__item small {
  display: block;
  margin-top: 2px;
  color: #94a3b8;
  font-size: 9px;
}

.team-notification-list {
  padding: 13px;
  border-radius: 13px;
  background: #f6faf9;
}

.team-notification-list h3 {
  margin: 0 0 9px;
  color: #334155;
  font-size: 12px;
}

.team-notification-item {
  display: grid;
  width: 100%;
  grid-template-columns: 7px minmax(0, 1fr);
  gap: 9px;
  padding: 10px 8px;
  border: 0;
  border-top: 1px solid #e7efed;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.team-notification-item:first-of-type {
  border-top: 0;
}

.team-notification-item__dot {
  width: 6px;
  height: 6px;
  margin-top: 5px;
  border-radius: 50%;
  background: #cbd5e1;
}

.team-notification-item.is-unread .team-notification-item__dot {
  background: #d97706;
}

.team-notification-item strong {
  display: block;
  color: #475569;
  font-size: 10px;
  font-weight: 560;
  line-height: 1.45;
}

.team-notification-item.is-unread strong {
  color: #25364d;
  font-weight: 700;
}

.team-notification-item small {
  color: #94a3b8;
  font-size: 9px;
}

.team-dialog-root {
  position: fixed;
  z-index: 2200;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgb(15 23 42 / 34%);
  backdrop-filter: blur(4px);
}

.team-dialog {
  width: min(520px, 100%);
  max-height: min(88vh, 760px);
  overflow: auto;
  border: 1px solid #dcece7;
  border-radius: 17px;
  background: #fff;
  box-shadow: 0 24px 80px rgb(15 23 42 / 22%);
}

.team-dialog > header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 20px 20px 14px;
}

.team-dialog > header h2 {
  margin: 4px 0 0;
  color: #172554;
  font-size: 20px;
}

.team-dialog > header button {
  width: 32px;
  height: 32px;
  border: 1px solid #e4ece9;
  border-radius: 9px;
  background: #fff;
  color: #64748b;
  font-size: 20px;
  cursor: pointer;
}

.team-dialog__body {
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding: 0 20px 20px;
}

.team-dialog__body label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: #475569;
  font-size: 10px;
  font-weight: 620;
}

.team-dialog__body label small {
  color: #94a3b8;
  font-weight: 400;
}

.team-dialog select,
.team-dialog input {
  height: 38px;
  padding: 0 10px;
}

.team-dialog textarea {
  min-height: 88px;
  padding: 10px;
  resize: vertical;
}

.team-dialog select:focus,
.team-dialog input:focus,
.team-dialog textarea:focus,
.team-member-row__role select:focus,
.team-task-status-select:focus {
  border-color: #5cb9a8;
  box-shadow: 0 0 0 3px rgb(15 118 110 / 8%);
}

.team-segmented {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  border-radius: 10px;
  background: #f2f7f5;
}

.team-segmented button {
  min-height: 34px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #64748b;
  font-family: inherit;
  font-size: 10px;
  cursor: pointer;
}

.team-segmented button.is-active {
  background: #fff;
  box-shadow: 0 2px 7px rgb(15 118 110 / 8%);
  color: #0f766e;
}

.team-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.team-dialog > footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px 18px;
  border-top: 1px solid #edf3f1;
}

.team-dialog > footer > button:first-child {
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid #dfe8e5;
  border-radius: 9px;
  background: #fff;
  color: #64748b;
  font-family: inherit;
  cursor: pointer;
}

.team-dialog-enter-active,
.team-dialog-leave-active {
  transition: opacity 0.18s ease;
}

.team-dialog-enter-from,
.team-dialog-leave-to {
  opacity: 0;
}

@media (width <= 980px) {
  .team-task-board {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .team-share-grid {
    grid-template-columns: 1fr;
  }

  .team-member-row {
    grid-template-columns: 38px minmax(140px, 1fr) 90px 120px 48px;
  }
}

@media (width <= 760px) {
  .team-hero {
    align-items: stretch;
    flex-direction: column;
    padding: 17px;
  }

  .team-hero__actions {
    justify-content: flex-end;
  }

  .team-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .team-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .team-panel {
    padding: 13px;
  }

  .team-panel__head {
    align-items: stretch;
    flex-direction: column;
    gap: 10px;
  }

  .team-member-row {
    grid-template-columns: 38px minmax(0, 1fr) auto;
    gap: 9px;
  }

  .team-member-row__status {
    grid-column: 2;
  }

  .team-member-row__role {
    grid-column: 3;
    grid-row: 1;
  }

  .team-member-row > .team-text-button {
    grid-column: 3;
    justify-self: end;
  }

  .team-icon-spacer {
    display: none;
  }

  .team-task-board {
    grid-template-columns: 1fr;
  }

  .team-share-card {
    grid-template-columns: 38px minmax(0, 1fr);
  }

  .team-share-card > .team-text-button {
    grid-column: 2;
    justify-self: start;
  }

  .team-activity-layout {
    grid-template-columns: 1fr;
  }
}

@media (width <= 960px) {
  .team-guest-preview {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (width <= 560px) {
  .team-guest-preview {
    grid-template-columns: 1fr;
  }
}

@media (width <= 460px) {
  .team-stats {
    grid-template-columns: 1fr;
  }

  .team-hero__meta {
    align-items: flex-start;
    flex-direction: column;
  }

  .team-form-grid {
    grid-template-columns: 1fr;
  }

  .team-dialog-root {
    align-items: flex-end;
    padding: 10px;
  }

  .team-dialog {
    max-height: 92vh;
    border-radius: 16px 16px 11px 11px;
  }
}
</style>

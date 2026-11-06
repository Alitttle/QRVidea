let teamData = null;
let confirmation = null;
const inviteToken = new URLSearchParams(location.hash.slice(1)).get('invite');
const teamDate = value => new Intl.DateTimeFormat(I18n.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
  typeof value === 'number' ? new Date(value * 1000) : new Date(value.replace(' ', 'T') + 'Z'));

function roleOptions(select, selected = 'editor') {
  const roles = me.workspace.role === 'owner' ? ['admin', 'editor', 'viewer'] : ['editor', 'viewer'];
  select.replaceChildren(...roles.map(role => new Option(t(`role_${role}`), role)));
  select.value = selected;
}

function confirmTeam(text, callback) {
  confirmation = callback;
  $('#team-confirm-text').textContent = text;
  $('#team-confirm-status').textContent = '';
  $('#team-confirm').showModal();
}

async function loadTeam() {
  if (view !== 'team' || !me) return;
  $('#team-guest').hidden = me.kind !== 'guest';
  $('#team-content').hidden = me.kind === 'guest';
  if (me.kind === 'guest') return;
  try {
    teamData = await request('/api/team');
    renderTeam();
  } catch (error) { $('#team-status').textContent = error.message; }
}

function renderTeam() {
  if (!me || !teamData) return;
  const manage = can('manage_team');
  for (const id of ['team-pending', 'team-events-section', 'team-invite-section', 'team-settings']) $(`#${id}`).hidden = !manage;
  if (document.activeElement !== $('#workspace-name')) $('#workspace-name').value = me.workspace.name;
  const inviteRole = $('#team-role').value || 'editor';
  roleOptions($('#team-role'), inviteRole);
  $('#team-members').replaceChildren(...teamData.members.map(member => {
    const row = node('article', '', 'team-row');
    const info = node('div', '', 'team-person');
    info.append(node('strong', member.email || t('guestIdentity')), node('span', t(`role_${member.role}`)));
    row.append(info);
    if (manage && member.id !== me.id && member.role !== 'owner' && (me.workspace.role === 'owner' || member.role !== 'admin')) {
      const controls = node('div', '', 'team-controls');
      const role = document.createElement('select'); role.setAttribute('aria-label', t('roleFor', { email: member.email })); roleOptions(role, member.role);
      const save = action(t('saveChanges'), async () => {
        save.disabled = true;
        try {
          await request(`/api/team/members/${member.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: role.value }) });
          await loadTeam(); $('#team-status').textContent = t('teamSaved');
        } catch (error) { $('#team-status').textContent = error.message; save.disabled = false; }
      });
      save.className = 'text-button';
      const remove = action(t('removeMember'), () => confirmTeam(t('removeMemberConfirm', { email: member.email }), async () => {
        await request(`/api/team/members/${member.id}`, { method: 'DELETE' }); await loadTeam();
      }));
      remove.className = 'text-button danger'; controls.append(role, save, remove); row.append(controls);
    }
    return row;
  }));
  const invites = teamData.invitations.map(invite => {
    const row = node('article', '', 'team-row');
    const info = node('div', '', 'team-person');
    info.append(node('strong', invite.email), node('span', `${t(`role_${invite.role}`)} · ${t('inviteExpires', { date: teamDate(invite.expires_at) })}`)); row.append(info);
    if (me.workspace.role === 'owner' || invite.role !== 'admin') {
      const revoke = action(t('revokeInvitation'), () => confirmTeam(t('revokeInvitationConfirm', { email: invite.email }), async () => {
        await request(`/api/team/invitations/${invite.id}`, { method: 'DELETE' }); await loadTeam();
      }));
      revoke.className = 'text-button'; row.append(revoke);
    }
    return row;
  });
  $('#team-invites').replaceChildren(...(invites.length ? invites : [node('p', t('noInvitations'), 'library-note')]));
  const events = teamData.events.map(event => {
    const row = node('article', '', 'team-event');
    const target = event.target.replace(/\((admin|editor|viewer)\)$/, (_, role) => `(${t(`role_${role}`)})`);
    row.append(node('strong', t(`teamEvent_${event.action}`)), node('span', target), node('small', `${event.actor} · ${teamDate(event.created_at)}`));
    return row;
  });
  $('#team-events').replaceChildren(...(events.length ? events : [node('p', t('noTeamActivity'), 'library-note')]));
}

$('#team-confirm-action').addEventListener('click', async event => {
  event.target.disabled = true;
  try { await confirmation(); $('#team-confirm').close(); $('#team-status').textContent = t('teamSaved'); }
  catch (error) { $('#team-confirm-status').textContent = error.message; }
  finally { event.target.disabled = false; }
});

$('#team-invite-form').addEventListener('submit', async event => {
  event.preventDefault(); const button = event.target.querySelector('button'); button.disabled = true;
  try {
    const result = await request('/api/team/invitations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('#team-email').value, role: $('#team-role').value }) });
    $('#invitation-result').hidden = false;
    $('#invitation-link').value = `${location.origin}/team#invite=${result.token}`;
    await loadTeam(); $('#team-status').textContent = t('invitationCreated');
  } catch (error) { $('#team-status').textContent = error.message; }
  finally { button.disabled = false; }
});

$('#copy-invitation').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#invitation-link').value); $('#team-status').textContent = t('invitationCopied'); }
  catch (_) { $('#invitation-link').focus(); $('#invitation-link').select(); $('#team-status').textContent = t('copyManually'); }
});

$('#workspace-name-form').addEventListener('submit', async event => {
  event.preventDefault(); const button = event.target.querySelector('button'); button.disabled = true;
  try {
    await request('/api/team/workspace', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('#workspace-name').value }) });
    me = await request('/api/me'); await refresh(); await loadTeam(); $('#team-status').textContent = t('teamSaved');
  } catch (error) { $('#team-status').textContent = error.message; }
  finally { button.disabled = false; }
});

$('#workspace-create-form').addEventListener('submit', async event => {
  event.preventDefault(); const button = event.target.querySelector('button'); button.disabled = true;
  try {
    await request('/api/workspaces', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('#new-workspace-name').value }) });
    location.href = '/team';
  } catch (error) { $('#team-status').textContent = error.message; button.disabled = false; }
});

async function showInvitation() {
  if (!inviteToken || view !== 'team') return;
  $('#team-invitation').hidden = false;
  $('#accept-invitation').hidden = true;
  if (me.kind === 'guest') {
    $('#invitation-description').textContent = t('errorTeamGuest');
    $('#invitation-register').hidden = false;
    $('#invitation-register').href = '/register#invite=' + encodeURIComponent(inviteToken);
    return;
  }
  try {
    const invite = await request('/api/workspaces/invitation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: inviteToken }) });
    $('#invitation-description').textContent = t('invitationDescription', { name: invite.workspace_name, role: t(`role_${invite.role}`) });
    $('#accept-invitation').hidden = false;
  } catch (error) { $('#invitation-description').textContent = error.message; }
}

$('#accept-invitation').addEventListener('click', async event => {
  event.target.disabled = true;
  try {
    await request('/api/workspaces/accept', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: inviteToken }) });
    location.replace('/team');
  } catch (error) { $('#invitation-description').textContent = error.message; event.target.disabled = false; }
});

window.addEventListener('qrveo-ready', async () => { await loadTeam(); await showInvitation(); });
I18n.subscribe(() => { renderTeam(); if (me) showInvitation(); });

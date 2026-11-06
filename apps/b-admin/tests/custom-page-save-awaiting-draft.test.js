/**
 * Documents the guard used by custom-page editor save button:
 * guest flow can create pageId in-session without loadPageData ever setting editPageLoaded,
 * so a successful save must mark the draft as loaded.
 * Run: node --test tests/custom-page-save-awaiting-draft.test.js
 */
import assert from 'node:assert/strict';
import test from 'node:test';

/** Mirrors editor.vue `awaitingRemoteDraft` computed (keep in sync). */
function awaitingRemoteDraft({
  isEditMode,
  routeId,
  guestMode,
  pageId,
  editPageLoaded
}) {
  const needLoadFromApi = (isEditMode && !!routeId) || (guestMode && !!pageId);
  return needLoadFromApi && !editPageLoaded;
}

test('guest after in-session create: pageId set but editPageLoaded false wrongly blocks save', () => {
  assert.equal(
    awaitingRemoteDraft({
      isEditMode: false,
      routeId: null,
      guestMode: true,
      pageId: 'new-id',
      editPageLoaded: false
    }),
    true
  );
});

test('guest after successful save: editPageLoaded true clears awaitingRemoteDraft', () => {
  assert.equal(
    awaitingRemoteDraft({
      isEditMode: false,
      routeId: null,
      guestMode: true,
      pageId: 'new-id',
      editPageLoaded: true
    }),
    false
  );
});

test('guest fresh create page: no pageId means not awaiting remote draft', () => {
  assert.equal(
    awaitingRemoteDraft({
      isEditMode: false,
      routeId: null,
      guestMode: true,
      pageId: null,
      editPageLoaded: false
    }),
    false
  );
});

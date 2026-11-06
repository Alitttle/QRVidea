import assert from 'node:assert/strict';
import test from 'node:test';
import { canOpenRteLlmModifyDialog } from '../src/pages/custom-page/utils/rte-llm-open-guard.ts';

test('canOpenRteLlmModifyDialog is false when rte is not active', async () => {
  assert.equal(await canOpenRteLlmModifyDialog({ rteActive: false }), false);
});

test('canOpenRteLlmModifyDialog is true when active and no beforeOpen', async () => {
  assert.equal(await canOpenRteLlmModifyDialog({ rteActive: true }), true);
});

test('canOpenRteLlmModifyDialog is false when beforeOpen returns false', async () => {
  assert.equal(
    await canOpenRteLlmModifyDialog({
      rteActive: true,
      beforeOpen: async () => false
    }),
    false
  );
});

test('canOpenRteLlmModifyDialog is true when beforeOpen returns true', async () => {
  assert.equal(
    await canOpenRteLlmModifyDialog({
      rteActive: true,
      beforeOpen: async () => true
    }),
    true
  );
});

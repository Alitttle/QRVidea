import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bindBottomNavClickEvents,
  unbindBottomNavClickEvents
} from '../src/pages/custom-page/plugins/multi-page-nav.ts';

test('after DOM node swap, unbind+bind re-attaches capture click to new element', () => {
  const el1 = {
    listeners: [],
    addEventListener(type, fn, capture) {
      this.listeners.push({ type, fn, capture });
    },
    removeEventListener(type, fn, capture) {
      this.listeners = this.listeners.filter(
        (l) => !(l.type === type && l.fn === fn && l.capture === capture)
      );
    },
    style: {}
  };
  const el2 = {
    listeners: [],
    addEventListener(type, fn, capture) {
      this.listeners.push({ type, fn, capture });
    },
    removeEventListener(type, fn, capture) {
      this.listeners = this.listeners.filter(
        (l) => !(l.type === type && l.fn === fn && l.capture === capture)
      );
    },
    style: {}
  };

  const navItem = {
    getEl: () => el1,
    getAttributes: () => ({ 'data-target-page': 'page-home' })
  };

  const editor = {
    select() {},
    getWrapper() {
      return {
        find(sel) {
          if (sel === '.cp-nav-item') return [navItem];
          if (sel === '[data-page-id]') {
            return [
              {
                getAttributes: () => ({ 'data-page-id': 'page-home' }),
                getEl: () => ({ style: {} })
              },
              {
                getAttributes: () => ({ 'data-page-id': 'page-other' }),
                getEl: () => ({ style: {} })
              }
            ];
          }
          return [];
        }
      };
    }
  };

  bindBottomNavClickEvents(editor);
  assert.equal(el1.listeners.length, 1);
  assert.equal(el2.listeners.length, 0);

  // Simulate GrapesJS re-render: same component model, new view element
  navItem.getEl = () => el2;
  bindBottomNavClickEvents(editor);
  assert.equal(
    el2.listeners.length,
    0,
    'second bind must not attach when flag still set (reproduces stale listener bug)'
  );

  unbindBottomNavClickEvents(editor);
  bindBottomNavClickEvents(editor);
  assert.equal(
    el2.listeners.length,
    1,
    'after unbind+bind, new el gets the handler'
  );
});

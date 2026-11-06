/**
 * Pure-function tests for queue-consumer (no Redis / child process).
 * Run: npx mocha -r ts-node/register ./test/queue-consumer.test.ts
 */
import assert from 'assert';
import {
  parseQueuePayload,
  resolveMaxConcurrentEncodes,
  shouldRunQueueConsumer,
  taskToChildEnv,
} from '../src/queue-consumer';

describe('queue-consumer', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('shouldRunQueueConsumer', () => {
    it('returns true when QUEUE_CONSUMER=1', () => {
      process.env.QUEUE_CONSUMER = '1';
      delete process.env.ENCODER_MODE;
      assert.strictEqual(shouldRunQueueConsumer(), true);
    });

    it('returns true when ENCODER_MODE=queue-worker', () => {
      delete process.env.QUEUE_CONSUMER;
      process.env.ENCODER_MODE = 'queue-worker';
      assert.strictEqual(shouldRunQueueConsumer(), true);
    });

    it('returns false by default', () => {
      delete process.env.QUEUE_CONSUMER;
      delete process.env.ENCODER_MODE;
      assert.strictEqual(shouldRunQueueConsumer(), false);
    });
  });

  describe('parseQueuePayload', () => {
    it('parses valid task', () => {
      const task = parseQueuePayload(
        JSON.stringify({
          sourceUrl: 'http://x/a.mp4',
          id: 'vid1',
          name: 'job-1',
          accountId: 'acc',
        }),
      );
      assert.ok(task);
      assert.strictEqual(task!.id, 'vid1');
      assert.strictEqual(task!.sourceUrl, 'http://x/a.mp4');
    });

    it('returns null for invalid json', () => {
      assert.strictEqual(parseQueuePayload('{'), null);
    });

    it('returns null when sourceUrl missing', () => {
      assert.strictEqual(
        parseQueuePayload(JSON.stringify({ id: 'vid1' })),
        null,
      );
    });
  });

  describe('taskToChildEnv', () => {
    it('maps fields and clears consumer flags', () => {
      const env = taskToChildEnv(
        {
          sourceUrl: 'http://x/a.mp4',
          name: 'cuplayer-encoder-x-1280-720',
          accountId: 'acc',
          id: 'vid1',
          vedioBitrate: 2000,
          width: 1280,
          height: 720,
          generateSprite: 'Y',
        },
        {
          NODE_ENV: 'production',
          QUEUE_CONSUMER: '1',
          ENCODER_MODE: 'queue-worker',
          STORAGE_PROVIDER: 'rustfs',
        },
      );
      assert.strictEqual(env.QUEUE_CONSUMER, '');
      assert.strictEqual(env.ENCODER_MODE, '');
      assert.strictEqual(env.sourceUrl, 'http://x/a.mp4');
      assert.strictEqual(env.id, 'vid1');
      assert.strictEqual(env.width, '1280');
      assert.strictEqual(env.generateSprite, 'Y');
      assert.strictEqual(env.platform, 'cuplayer');
      assert.strictEqual(env.STORAGE_PROVIDER, 'rustfs');
    });
  });

  describe('resolveMaxConcurrentEncodes', () => {
    it('defaults to 1', () => {
      assert.strictEqual(resolveMaxConcurrentEncodes({}), 1);
    });

    it('reads VOD_MAX_CONCURRENT_ENCODES', () => {
      assert.strictEqual(
        resolveMaxConcurrentEncodes({ VOD_MAX_CONCURRENT_ENCODES: '4' }),
        4,
      );
    });
  });
});

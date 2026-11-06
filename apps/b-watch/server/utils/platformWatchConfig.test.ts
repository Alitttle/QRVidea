import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isPlatformDefaultHost,
  normalizeHost
} from './platformWatchConfig.ts'

test('private deployment IP hosts are platform hosts, not custom domains', () => {
  assert.equal(isPlatformDefaultHost('10.56.164.41:30112'), true)
  assert.equal(isPlatformDefaultHost('192.168.1.20:30112'), true)
  assert.equal(isPlatformDefaultHost('[::1]:30112'), true)
})

test('custom domains still require domain validation', () => {
  assert.equal(isPlatformDefaultHost('v.example.com'), false)
  assert.equal(isPlatformDefaultHost('customer.example.com:30112'), false)
})

test('normalizeHost removes port and normalizes case', () => {
  assert.equal(normalizeHost('LOCALHOST:30112'), 'localhost')
})

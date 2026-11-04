import test from 'node:test'
import assert from 'node:assert/strict'
import { registrationError } from './registrationValidation.js'

test('rejects malformed email before submitting and identifies the field', () => {
  for (const email of ['learner', 'a@host', ' a@example.com', 'a@example.com ', `${'a'.repeat(243)}@example.com`])
    assert.match(registrationError(email, 'x', 'x'), /이메일/)
})
test('preserves password rules and confirmation', () => {
  assert.match(registrationError('a@example.com', '   ', '   '), /공백/)
  assert.match(registrationError('a@example.com', 'x', 'y'), /일치/)
  assert.equal(registrationError('a@example.com', 'x', 'x'), '')
  assert.equal(registrationError('a@example.com', ' x ', ' x '), '')
})

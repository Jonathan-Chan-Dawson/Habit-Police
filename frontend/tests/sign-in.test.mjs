import assert from 'node:assert/strict';
import test from 'node:test';
import { authMessage, checkForm, linkError } from '../src/services/sign-in.ts';
import { userToken } from '../src/services/auth.ts';

test('the form catches mistakes before calling Supabase', () => {
  assert.match(checkForm('signin', 'nope', 'secret123'), /valid email/);
  assert.match(checkForm('signin', 'a@b.co', ''), /password/);
  assert.match(checkForm('signup', 'a@b.co', 'short'), /at least 8/);
  assert.equal(checkForm('signin', 'a@b.co', 'short'), undefined);
  assert.equal(checkForm('signup', ' a@b.co ', 'longenough'), undefined);
});

test('auth errors become plain messages without provider details', () => {
  assert.match(authMessage({ code: 'invalid_credentials', status: 400 }), /do not match/);
  assert.match(authMessage({ code: 'email_not_confirmed' }), /inbox/);
  assert.match(authMessage({ code: 'over_email_send_rate_limit', status: 429 }), /Too many/);
  assert.match(authMessage({ name: 'AuthRetryableFetchError', status: 0 }), /connection/);
  for (const error of [undefined, new Error('secret detail'), { code: 'new_code' }])
    assert.equal(authMessage(error), 'Something went wrong. Please try again.');
});

test('only failed email links show a notice', () => {
  assert.match(linkError('#error=access_denied&error_code=otp_expired'), /expired/);
  assert.match(linkError('#error=server_error'), /did not work/);
  for (const hash of ['', '#judge=abc', '#access_token=x&type=signup'])
    assert.equal(linkError(hash), undefined);
});

test('a token is only used for the account that is on screen', async () => {
  const account = (session) => ({ userId: 'me', getSession: async () => ({ data: { session } }) });
  const session = (id, access_token = 'token') => ({ user: { id }, access_token });
  assert.equal(await userToken(account(session('me')))(), 'token');
  await assert.rejects(userToken(account(session('other')))(), /Missing access token/);
  await assert.rejects(userToken(account(null))(), /Missing access token/);
});

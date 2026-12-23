import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { handleEnquiry } from '../src/worker/enquiry.ts';

const env = { RESEND_API_KEY: 'key', ENQUIRY_TO: 'to@example.com', ENQUIRY_FROM: 'Site <from@example.com>' };
const valid = { firstName: 'Ann', lastName: 'Lee', phone: '+1 555 0100', email: 'ann@example.com', question: 'Hi\nthere' };
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function post(fields: Record<string, string>, origin = 'https://site.test') {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  return new Request('https://site.test/api/enquiry', { method: 'POST', body, headers: { Origin: origin } });
}

function mockResend(status = 200) {
  const sent: any[] = [];
  globalThis.fetch = async (_url, init) => {
    sent.push(JSON.parse(init!.body as string));
    return new Response('{}', { status });
  };
  return sent;
}

test('sends a valid enquiry with reply-to set to the visitor', async () => {
  const sent = mockResend();
  assert.equal((await handleEnquiry(post(valid), env)).status, 200);
  assert.deepEqual(sent[0].to, ['to@example.com']);
  assert.equal(sent[0].reply_to, 'ann@example.com');
  assert.match(sent[0].text, /Hi\nthere/);
});

test('rejects missing fields, a bad email and another origin', async () => {
  const sent = mockResend();
  assert.equal((await handleEnquiry(post({ ...valid, phone: ' ' }), env)).status, 400);
  assert.equal((await handleEnquiry(post({ ...valid, email: 'nope' }), env)).status, 400);
  assert.equal((await handleEnquiry(post(valid, 'https://evil.test'), env)).status, 403);
  assert.equal(sent.length, 0);
});

test('keeps line breaks out of the subject', async () => {
  const sent = mockResend();
  await handleEnquiry(post({ ...valid, firstName: 'Ann\r\nBcc: x' }), env);
  assert.doesNotMatch(sent[0].subject, /[\r\n]/);
});

test('silently drops bots that fill in the hidden field', async () => {
  const sent = mockResend();
  assert.equal((await handleEnquiry(post({ ...valid, website: 'x' }), env)).status, 200);
  assert.equal(sent.length, 0);
});

test('reports an error when Resend fails or is not configured', async () => {
  mockResend(403);
  assert.equal((await handleEnquiry(post(valid), env)).status, 502);
  assert.equal((await handleEnquiry(post(valid), {})).status, 500);
});

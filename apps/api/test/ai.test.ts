import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { env } from '../src/config/env';
import type * as Ai from '../src/services/ai';

const schema = z.object({ key: z.string() });
const answer = (text: string, status = 'completed') =>
  Response.json({
    status,
    steps: [
      { type: 'thought', signature: 'x' },
      { type: 'model_output', content: [{ type: 'text', text }] },
    ],
  });

/** Stands in for Gemini. No test ever reaches the real one. */
describe('asking Gemini', () => {
  const fake = vi.fn<typeof fetch>();
  let ai: typeof Ai;
  beforeEach(async () => {
    vi.resetModules();
    const fresh = (await import('../src/config/env')).env;
    fresh.AI = 'on';
    fresh.GEMINI_API_KEY = 'test-key';
    ai = await import('../src/services/ai');
    fake.mockReset();
    vi.stubGlobal('fetch', fake);
  });
  afterEach(() => vi.unstubAllGlobals());
  const ask = () => ai.askAi({ task: 'test', schema, prompt: 'pyaaz' });

  it('returns checked data, and asks Google not to store it', async () => {
    fake.mockResolvedValue(answer('{"key":"onion"}'));
    expect(await ask()).toEqual({ key: 'onion' });
    const body = JSON.parse(String(fake.mock.calls[0]![1]!.body));
    expect(body).toMatchObject({ store: false, model: env.AI_MODEL, input: 'pyaaz' });
    expect(body.response_format.schema.required).toEqual(['key']);
  });
  it.each([
    ['another shape', '{"name":1}', 'completed'],
    ['no JSON', 'sorry', 'completed'],
    ['an unfinished answer', '{"key":"onion"}', 'incomplete'],
  ])('gives nothing for %s', async (_, text, status) => {
    fake.mockResolvedValue(answer(text, status));
    expect(await ask()).toBeNull();
  });
  it('tries once more when Gemini is busy', async () => {
    fake.mockResolvedValueOnce(new Response('', { status: 503 }));
    fake.mockResolvedValueOnce(answer('{"key":"onion"}'));
    expect(await ask()).toEqual({ key: 'onion' });
  });
  it('waits for a busy or full Gemini when nobody is waiting for the answer', async () => {
    for (const status of [429, 503, 429]) fake.mockResolvedValueOnce(new Response('', { status }));
    fake.mockResolvedValueOnce(answer('{"key":"onion"}'));
    expect(await ai.askAi({ task: 'test', schema, prompt: 'pyaaz', patient: true })).toEqual({
      key: 'onion',
    });
    expect(ai.aiReady()).toBe(true);
  });
  it.each([401, 403, 429])('pauses after %i', async (status) => {
    fake.mockResolvedValue(new Response('{}', { status }));
    expect(await ask()).toBeNull();
    expect(ai.aiReady()).toBe(false);
    expect(await ask()).toBeNull();
    expect(fake).toHaveBeenCalledTimes(1);
  });
});

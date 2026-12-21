import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { z } from 'zod';
import { supportedFile, wrongOrigin } from '../src/lib/server/attachments';
import * as mealPhoto from '../src/lib/meal-photo';

const route = ts.transpileModule(readFileSync('src/app/api/assistant/route.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const url = 'https://health-os.example/api/assistant';
const userId = 'synthetic-account';

function loadRoute(responseText: string, status = 'completed') {
  const calls: Record<string, unknown>[] = [];
  let reservations = 0;
  const imports: Record<string, unknown> = {
    zod: { z },
    '@/lib/server/current-user': { getCurrentUserId: async () => userId },
    '@/lib/server/db': {
      isDatabaseConfigured: () => true,
      prisma: {
        assistantConnection: { findUnique: async () => ({ encryptedKey: 'test-credential' }) },
        $executeRaw: async () => { reservations++; return 1; },
      },
    },
    '@/lib/server/attachments': { supportedFile, wrongOrigin },
    '@/lib/meal-photo': mealPhoto,
    '@/lib/security': { decryptSecret: () => 'not-a-real-key' },
  };
  const exports = {} as { POST: (request: Request) => Promise<Response> };
  runInNewContext(route, {
    exports, Response, File, Buffer, AbortSignal,
    require: (name: string) => {
      assert.ok(Object.hasOwn(imports, name), 'Unexpected import: ' + name);
      return imports[name];
    },
    fetch: async (endpoint: string, init: RequestInit) => {
      assert.equal(endpoint, 'https://api.openai.com/v1/responses');
      calls.push(JSON.parse(String(init.body)));
      return Response.json({
        status, output: [{ type: 'message', content: [{ type: 'output_text', text: responseText }] }],
      });
    },
  });
  return { post: exports.POST, calls, reservations: () => reservations };
}

function question(reviewed: boolean) {
  return new Request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'Summarize this example.', records: 'Synthetic record.', reviewed }) });
}

function image(kind: 'meal' | 'workout', reviewed: boolean) {
  const form = new FormData();
  form.set('kind', kind);
  form.set('reviewed', reviewed ? 'yes' : 'no');
  // Synthetic signature bytes; the mocked provider does not decode pixels.
  form.set('file', new Blob([Uint8Array.of(255, 216, 255, 0, 255, 217)], { type: 'image/jpeg' }), 'fixture.jpg');
  return new Request(url, { method: 'POST', headers: { 'x-health-account': userId }, body: form });
}

test('the assistant does not send or reserve anything before text or photo review', async () => {
  const h = loadRoute('Not sent');
  for (const request of [question(false), image('workout', false), image('meal', false)]) {
    assert.equal((await h.post(request)).status, 400);
  }
  assert.equal(h.calls.length, 0);
  assert.equal(h.reservations(), 0);
});

test('reviewed text and both photo paths use Luna with storage disabled', async () => {
  const workout = { name: 'Walk', durationMin: 30, calories: null, intensity: null, notes: '' };
  const meal = { items: [{ food: 'Toast', portion: '1 slice', calories: 90, proteinG: 3, carbsG: 15, fatG: 2 }], uncertainty: '' };
  const scenarios = [
    { request: question(true), providerText: 'Example answer', result: { answer: 'Example answer' }, schema: undefined },
    { request: image('workout', true), providerText: JSON.stringify(workout), result: { workout }, schema: 'workout' },
    { request: image('meal', true), providerText: JSON.stringify(meal), result: { estimate: meal }, schema: 'meal_estimate' },
  ];
  for (const { request, providerText, result, schema } of scenarios) {
    const h = loadRoute(providerText);
    const response = await h.post(request);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await response.json(), result);
    assert.equal(h.reservations(), 1);
    assert.equal(h.calls.length, 1);
    const { model, reasoning, store, text, input } = h.calls[0] as {
      model: string; reasoning: unknown; store: boolean; text?: { format: { name: string; strict: boolean } };
      input: string | { content: { type: string }[] }[];
    };
    assert.equal(model, 'gpt-6-luna');
    assert.deepEqual(reasoning, { effort: 'none' });
    assert.equal(store, false);
    if (schema) {
      assert.equal(text?.format.name, schema);
      assert.equal(text?.format.strict, true);
      assert.ok(Array.isArray(input) && input[0].content.some(part => part.type === 'input_image'));
    } else {
      assert.equal(text, undefined);
      assert.equal(typeof input, 'string');
    }
  }
});

test('an incomplete response or unrecognizable meal does not produce a draft', async () => {
  const incomplete = loadRoute('Partial text', 'incomplete');
  assert.equal((await incomplete.post(question(true))).status, 502);
  const blankMeal = loadRoute(JSON.stringify({ items: [], uncertainty: 'Cannot tell' }));
  assert.equal((await blankMeal.post(image('meal', true))).status, 422);
});

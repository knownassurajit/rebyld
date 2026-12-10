'use strict';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server');
const { buildSystemPrompt, buildUserPrompt, getAdaptation } = require('../llm');

describe('LLM prompt formatting and client', () => {
  test('buildSystemPrompt returns non-empty instruction string', () => {
    const prompt = buildSystemPrompt();
    assert.match(prompt, /REBYLD/);
    assert.match(prompt, /valid JSON/);
  });

  test('buildUserPrompt formats user profile and changed metrics correctly', () => {
    const input = {
      profile: {
        name: 'Alex',
        age: 30,
        sex: 'male',
        heightCm: 175,
        weightKg: 75,
        targetWeightKg: 70,
        fitnessGoal: 'weight-loss',
        primaryObjective: '5k-run',
        experienceLevel: 'intermediate',
        equipment: ['dumbbells', 'bodyweight'],
        daysPerWeek: 4,
        dietPreference: 'vegetarian',
        intolerances: ['dairy'],
      },
      metrics: {
        weight: 74,
        targetKcal: 1800,
        targetProtein: 140,
        targetWater: 3.5,
      },
      changedField: 'daily calories',
    };

    const userPrompt = buildUserPrompt(input);
    assert.match(userPrompt, /Alex/);
    assert.match(userPrompt, /weight-loss/);
    assert.match(userPrompt, /dairy/);
    assert.match(userPrompt, /daily calories/);
  });

  test('buildUserPrompt handles null profile gracefully', () => {
    const userPrompt = buildUserPrompt({
      profile: null,
      metrics: { weight: 65 },
      changedField: 'weight',
    });
    assert.match(userPrompt, /No profile provided/);
    assert.match(userPrompt, /Weight: 65 kg/);
  });

  test('getAdaptation parses successful LLM mock response', async () => {
    const mockPayload = {
      workoutAdjustment: {
        intensityChange: 'maintain',
        recommendation: 'Keep pace steady',
        daysPerWeekSuggested: 4,
      },
      dietAdjustment: {
        targetKcal: 1600,
        targetProteinG: 135,
        targetWaterL: 4.0,
        mealTimingNote: 'Eat within 60 mins',
        foodFocus: 'Lean protein',
      },
      scheduleNote: 'Rest on Wednesday',
      rationale: 'Caloric adjustment matches weight goal',
      urgency: 'low',
    };

    const mockFetch = async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(mockPayload) } }],
      }),
    });

    const res = await getAdaptation(
      { profile: null, metrics: { weight: 60 }, changedField: 'weight' },
      mockFetch
    );
    assert.deepEqual(res, mockPayload);
  });

  test('getAdaptation throws on non-ok HTTP status', async () => {
    const mockFetch = async () => ({
      ok: false,
      status: 500,
      text: async () => 'Internal model error',
    });

    await assert.rejects(
      () => getAdaptation({ profile: null, metrics: {}, changedField: 'target' }, mockFetch),
      /LLM API error 500/
    );
  });
});

describe('Express API server routes', () => {
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test('GET /health returns status ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(typeof body.ts, 'number');
  });

  test('GET /unknown-route returns 404', async () => {
    const res = await fetch(`${baseUrl}/not-a-real-path`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, 'Not found');
  });

  test('POST /api/adapt rejects request without metrics or changedField', async () => {
    const res = await fetch(`${baseUrl}/api/adapt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /Missing required fields/);
  });

  test('POST /api/adapt rejects non-numeric metric values', async () => {
    const res = await fetch(`${baseUrl}/api/adapt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        metrics: { weight: 'invalid-string' },
        changedField: 'weight',
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /must be a number/);
  });

  test('POST /api/adapt accepts null or omitted metric values', async () => {
    const res = await fetch(`${baseUrl}/api/adapt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        metrics: { weight: null, targetKcal: 1600, targetProtein: null, targetWater: 3.5 },
        changedField: 'weight',
      }),
    });
    // Should NOT be 400 (either 503 fallback when LLM offline or 200)
    assert.notEqual(res.status, 400);
  });

  test('POST /api/adapt returns 503 fallback when LLM connection fails', async () => {
    const res = await fetch(`${baseUrl}/api/adapt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        metrics: { weight: 65, targetKcal: 1600 },
        changedField: 'weight',
      }),
    });
    // In test environment, the LLM service at localhost:8000 is offline
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.fallback, true);
    assert.match(body.error, /LLM service unavailable/);
  });

  test('CORS headers allow Android emulator and localhost origins', async () => {
    const allowedOrigins = [
      'http://localhost:8080',
      'http://10.0.2.2:8080',
      'https://appassets.androidplatform.net',
    ];

    for (const origin of allowedOrigins) {
      const res = await fetch(`${baseUrl}/health`, {
        headers: { Origin: origin },
      });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('access-control-allow-origin'), origin);
    }
  });
});

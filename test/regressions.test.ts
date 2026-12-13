import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { analyze, emergencyCount, isEmergency } from '../shared/extract.ts';

// Regression tests for the QA sweep of 30 November 2026 (shared logic and the server).

describe('saying you are safe is not danger', () => {
  const urgency = (answer: string) => analyze('My neighbour threatened me', [{ field: 'urgency', text: answer }]).complaint.urgency;

  test('"right now" and "abhi" in a safety answer no longer bring the 112 card forward', () => {
    for (const t of ['Yes, I am safe right now', 'haan main abhi theek hoon', 'main abhi safe hoon', 'हाँ, मैं अभी सुरक्षित हूँ']) {
      assert.equal(emergencyCount(t), 0, t);
      assert.equal(isEmergency(t), false, t);
    }
  });

  test('"main abhi safe hoon" is written as safe, not as an ongoing threat', () => {
    assert.equal(urgency('main abhi safe hoon'), 'The complainant says they are safe now.');
  });

  test('real danger still counts, with or without a safety word in another sentence', () => {
    assert.equal(emergencyCount('No, he is still following me right now'), 2);
    assert.equal(emergencyCount('I am safe now. He is here right now!'), 2);
    assert.equal(emergencyCount('I am safe but he is outside my door right now'), 1);
    assert.match(urgency('No, he is still following me right now'), /threat is ongoing/);
  });
});

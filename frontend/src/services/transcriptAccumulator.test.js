import test from 'node:test';
import assert from 'node:assert/strict';
import {
  composeAuthoritativeAnswer,
  extractRecognitionDelta,
  mergeTranscriptChunk,
} from './transcriptAccumulator.js';

test('preserves multiple final sentences across pauses without overwriting', () => {
  const seen = new Set();

  const ev1 = {
    resultIndex: 0,
    results: [{ isFinal: true, 0: { transcript: 'I am a final year computer science student.' } }],
  };
  const ev2 = {
    resultIndex: 1,
    results: [
      { isFinal: true, 0: { transcript: 'I am a final year computer science student.' } },
      { isFinal: true, 0: { transcript: 'I built Cogniview using FastAPI and React.' } },
    ],
  };

  let accumulated = '';
  const d1 = extractRecognitionDelta(ev1, seen);
  accumulated = mergeTranscriptChunk(accumulated, d1.finalChunk);

  const d2 = extractRecognitionDelta(ev2, seen);
  accumulated = mergeTranscriptChunk(accumulated, d2.finalChunk);

  assert.equal(
    accumulated,
    'I am a final year computer science student. I built Cogniview using FastAPI and React.'
  );
});

test('deduplicates re-emitted final indices and trailing duplicate chunks', () => {
  const seen = new Set();
  const ev = {
    resultIndex: 0,
    results: [{ isFinal: true, 0: { transcript: 'We deployed with Docker and SQLite.' } }],
  };

  const d1 = extractRecognitionDelta(ev, seen);
  const afterFirst = mergeTranscriptChunk('', d1.finalChunk);
  // Same result index re-emitted
  const d2 = extractRecognitionDelta(ev, seen);
  const afterSecond = mergeTranscriptChunk(afterFirst, d2.finalChunk);
  // Exact trailing duplicate chunk across a restart
  const afterRestartDuplicate = mergeTranscriptChunk(
    afterSecond,
    'We deployed with Docker and SQLite.'
  );

  assert.equal(afterRestartDuplicate, 'We deployed with Docker and SQLite.');
});

test('distinguishes interim results from final results and preserves interim on submit', () => {
  const seen = new Set();
  const ev = {
    resultIndex: 0,
    results: [
      { isFinal: true, 0: { transcript: 'First sentence complete.' } },
      { isFinal: false, 0: { transcript: 'Second sentence still' } },
    ],
  };

  const delta = extractRecognitionDelta(ev, seen);
  assert.equal(delta.finalChunk, 'First sentence complete.');
  assert.equal(delta.interimChunk, 'Second sentence still');

  const authoritative = composeAuthoritativeAnswer(delta.finalChunk, delta.interimChunk);
  assert.equal(authoritative, 'First sentence complete. Second sentence still');
});

test('preserves edited text across recognition restarts', () => {
  const corrected = 'I am a final-year CSE student specializing in Generative AI.';
  const seenAfterRestart = new Set();
  const afterRestartEvent = {
    resultIndex: 0,
    results: [{ isFinal: true, 0: { transcript: 'Recently I built an interview coach.' } }],
  };

  const delta = extractRecognitionDelta(afterRestartEvent, seenAfterRestart);
  const combined = mergeTranscriptChunk(corrected, delta.finalChunk);

  assert.equal(
    combined,
    'I am a final-year CSE student specializing in Generative AI. Recently I built an interview coach.'
  );
});

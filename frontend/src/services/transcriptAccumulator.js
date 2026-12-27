/**
 * Pure helpers for safe, duplicate-free SpeechRecognition transcript accumulation.
 * Keeps previously captured/edited final text intact across pauses, restarts,
 * interim updates, and manual edits.
 */

function normalizeWhitespace(text) {
  return (text || '').replace(/\s+/g, ' ').trim();
}

/**
 * Append an incoming finalized chunk to existing text while preventing
 * exact duplicate trailing segment appends (common when Web Speech API
 * re-emits an overlapping result index on Edge/Chromium).
 */
export function mergeTranscriptChunk(existingText, incomingChunk) {
  const existing = normalizeWhitespace(existingText);
  const incoming = normalizeWhitespace(incomingChunk);

  if (!incoming) return existing;
  if (!existing) return incoming;

  const existingLower = existing.toLowerCase();
  const incomingLower = incoming.toLowerCase();

  // Exact trailing duplicate (case-insensitive)
  if (existingLower === incomingLower || existingLower.endsWith(` ${incomingLower}`)) {
    return existing;
  }

  return `${existing} ${incoming}`;
}

/**
 * Compose the authoritative candidate answer from committed/edited text
 * plus any remaining unfinalized interim recognition text.
 */
export function composeAuthoritativeAnswer(committedText, interimText) {
  return mergeTranscriptChunk(committedText, interimText);
}

/**
 * Process a Web Speech API SpeechRecognitionEvent safely.
 *
 * Uses a Set/index tracker (`processedFinalIndices`) so that even if a browser
 * re-sends earlier finalized entries in `event.results`, each finalized result
 * index is appended at most once for that recognition session.
 *
 * @param {SpeechRecognitionEvent} event
 * @param {Set<number>} processedFinalIndices - mutated with newly finalized indices
 * @returns {{ finalChunk: string, interimChunk: string }}
 */
export function extractRecognitionDelta(event, processedFinalIndices) {
  const results = event?.results;
  if (!results || typeof results.length !== 'number') {
    return { finalChunk: '', interimChunk: '' };
  }

  const startIndex = Math.max(0, Number.isInteger(event.resultIndex) ? event.resultIndex : 0);
  const finalParts = [];
  const interimParts = [];

  for (let i = startIndex; i < results.length; i += 1) {
    const result = results[i];
    if (!result || !result[0]) continue;
    const piece = normalizeWhitespace(result[0].transcript || '');
    if (!piece) continue;

    if (result.isFinal) {
      if (processedFinalIndices && processedFinalIndices.has(i)) {
        continue;
      }
      if (processedFinalIndices) {
        processedFinalIndices.add(i);
      }
      finalParts.push(piece);
    } else {
      interimParts.push(piece);
    }
  }

  return {
    finalChunk: finalParts.join(' ').trim(),
    interimChunk: interimParts.join(' ').trim(),
  };
}

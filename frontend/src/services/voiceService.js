const FEMALE_VOICE_HINTS = [
  'female',
  'woman',
  'zira',
  'jenny',
  'aria',
  'hazel',
  'libby',
  'sonia',
  'natasha',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'tessa',
  'ava',
  'allison',
  'serena',
  'susan',
  'catherine',
  'fiona',
  'kate',
  'google uk english female',
  'google us english',
];

const MALE_VOICE_HINTS = [
  'male',
  'man',
  'david',
  'mark',
  'guy',
  'george',
  'ryan',
  'christopher',
  'eric',
  'daniel',
  'alex',
  'fred',
  'oliver',
  'arthur',
  'aaron',
  'tom',
  'richard',
  'james',
  'google uk english male',
];

function scoreVoice(voice, targetGender) {
  const name = (voice.name || '').toLowerCase();
  const uri = (voice.voiceURI || '').toLowerCase();
  const lang = (voice.lang || '').toLowerCase();
  const combined = `${name} ${uri}`;
  const explicitGender = typeof voice.gender === 'string' ? voice.gender.toLowerCase() : '';

  let score = 0;

  // 1. Language preference: clear English voices
  if (lang.startsWith('en-us') || lang.startsWith('en-gb')) {
    score += 30;
  } else if (lang.startsWith('en')) {
    score += 20;
  } else {
    score -= 40;
  }

  // 2. Quality preference: natural/neural voices
  if (
    combined.includes('natural') ||
    combined.includes('neural') ||
    combined.includes('google') ||
    combined.includes('enhanced')
  ) {
    score += 12;
  }

  // 3. Gender matching via multiple signals (explicit property, URI/name tokens, known voice hints)
  const targetHints = targetGender === 'female' ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
  const oppositeHints = targetGender === 'female' ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;

  let isGenderMatch = false;

  if (explicitGender === targetGender) {
    score += 50;
    isGenderMatch = true;
  } else if (explicitGender && explicitGender !== targetGender) {
    score -= 50;
  }

  // Check exact word / hint matches (avoid 'female' matching 'male' substring)
  const matchesTargetHint = targetHints.some((hint) => {
    if (hint === 'male' || hint === 'man') {
      return new RegExp(`\\b${hint}\\b`, 'i').test(combined);
    }
    return combined.includes(hint);
  });

  const matchesOppositeHint = oppositeHints.some((hint) => {
    if (hint === 'male' || hint === 'man') {
      return new RegExp(`\\b${hint}\\b`, 'i').test(combined);
    }
    return combined.includes(hint);
  });

  if (matchesTargetHint && !matchesOppositeHint) {
    score += 45;
    isGenderMatch = true;
  } else if (matchesOppositeHint && !matchesTargetHint) {
    score -= 35;
  }

  if (voice.localService) {
    score += 3;
  }

  return { score, isGenderMatch, isEnglish: lang.startsWith('en') };
}

/**
 * Select the best available speechSynthesis voice matching the interviewer profile gender.
 */
export function selectInterviewerVoice(voices, interviewerGender = 'female') {
  if (!Array.isArray(voices) || voices.length === 0) {
    return {
      voice: null,
      matchQuality: 'none',
      reason: 'No speech synthesis voices are currently available in this browser.',
    };
  }

  const ranked = voices
    .map((voice) => ({
      voice,
      ...scoreVoice(voice, interviewerGender),
    }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  if (!best) {
    return {
      voice: null,
      matchQuality: 'none',
      reason: 'No speech synthesis voices found.',
    };
  }

  if (best.isGenderMatch && best.isEnglish) {
    return {
      voice: best.voice,
      matchQuality: 'matched',
      reason: `Using ${best.voice.name} (${best.voice.lang}).`,
    };
  }

  return {
    voice: best.voice,
    matchQuality: 'fallback',
    reason: `No dedicated ${interviewerGender} English voice was detected by this browser; using fallback voice "${best.voice.name}".`,
  };
}

/**
 * Subscribe to browser speechSynthesis voice list updates (handles async loading).
 */
export function subscribeToVoices(onVoicesUpdate) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onVoicesUpdate([]);
    return () => {};
  }

  const load = () => {
    const list = window.speechSynthesis.getVoices() || [];
    onVoicesUpdate(list);
  };

  load();
  window.speechSynthesis.addEventListener?.('voiceschanged', load);

  return () => {
    window.speechSynthesis.removeEventListener?.('voiceschanged', load);
  };
}

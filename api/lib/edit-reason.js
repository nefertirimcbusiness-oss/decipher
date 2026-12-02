// Validation for the "reason for edit" a user must give before changing a page.
//
// Owner decision (2026-11-14): the reason must be at least 250 characters and
// grammatically sound. The server is the source of truth; the edit form shows
// the same requirement so it is visible before the user submits.
//
// IMPORTANT — this is a junk filter, not a grammar checker. A real grammar check
// needs a language model, which we will not put on this path: it must work with
// no key, no network and no rate limit, and a false "your grammar is wrong"
// verdict on someone's own account of their trauma would be cruel. What this
// catches is gibberish — keyboard mash, "aaaaaaa", "I forgot lol", a pasted blob
// with no sentence in it. It cannot tell a clumsy sentence from a correct one,
// and it is not meant to.

const MIN_LENGTH = 250;

// One sentence: a capital letter, at least a few words of content, then terminal
// punctuation, sitting at the start of the text or after a previous sentence.
// Deliberately loose — abbreviations, ellipses and missing commas all pass.
const SENTENCE = /(?:^|[.!?]\s+|\n)[A-Z][^.!?]{9,}[.!?](?:\s|$|\n)/;

const MESSAGES = {
  EDIT_REASON_REQUIRED:
    'Please write why you are changing this page before saving.',
  EDIT_REASON_TOO_SHORT:
    `Please explain the change in at least ${MIN_LENGTH} characters — a sentence or two about what you are changing and why.`,
  EDIT_REASON_NO_SENTENCE:
    'Please write the reason as a sentence or two: start with a capital letter, use spaces between words, and end with a full stop.',
  EDIT_REASON_GIBBERISH:
    'That does not read like an explanation yet. Please write, in your own words, what you are changing on this page and why.',
};

// Returns the reason code of the first junk pattern the text matches, or null.
function junkPattern(text) {
  const nonSpace = text.replace(/\s+/g, '');
  if (nonSpace.length === 0) return 'EDIT_REASON_GIBBERISH';

  // Letters must make up most of what is there: "!@#$%^&*()" repeated is not a
  // reason, and neither is a run of digits or symbols.
  const letters = (nonSpace.match(/\p{L}/gu) || []).length;
  if (letters / nonSpace.length < 0.55) return 'EDIT_REASON_GIBBERISH';

  // A character held down, or a single "word" that no word could be.
  if (/(.)\1{7,}/u.test(text)) return 'EDIT_REASON_GIBBERISH';
  if (/\S{45,}/u.test(text)) return 'EDIT_REASON_GIBBERISH';

  // Real prose at this length has dozens of words; a handful means it is padded
  // with something other than words.
  const words = text.toLowerCase().match(/\p{L}+/gu) || [];
  if (words.length < 25) return 'EDIT_REASON_GIBBERISH';

  // The same word over and over is padding, not an explanation.
  const distinct = new Set(words).size;
  if (distinct / words.length < 0.25) return 'EDIT_REASON_GIBBERISH';

  if (!SENTENCE.test(text)) return 'EDIT_REASON_NO_SENTENCE';

  return null;
}

/**
 * @param {unknown} raw the `reason` field from the request body
 * @returns {{ok: true, reason: string} | {ok: false, code: string, error: string}}
 */
export function checkEditReason(raw) {
  const reason = typeof raw === 'string' ? raw.trim() : '';

  if (reason.length === 0) {
    return { ok: false, code: 'EDIT_REASON_REQUIRED', error: MESSAGES.EDIT_REASON_REQUIRED };
  }

  if (reason.length < MIN_LENGTH) {
    return {
      ok: false,
      code: 'EDIT_REASON_TOO_SHORT',
      error: `${MESSAGES.EDIT_REASON_TOO_SHORT} You have written ${reason.length} so far.`,
    };
  }

  const junk = junkPattern(reason);
  if (junk) {
    return { ok: false, code: junk, error: MESSAGES[junk] };
  }

  return { ok: true, reason };
}

export const MIN_EDIT_REASON_LENGTH = MIN_LENGTH;

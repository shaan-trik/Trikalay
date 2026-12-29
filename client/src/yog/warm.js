// While a page that leads to a sitting is read, what that sitting is made of comes in, so it opens and begins at once.
// It stays on the phone, so this costs internet only the first time.
import { practicesIn, stepsOf } from '../../../shared/breath.js';
import { insideOf } from '../../../shared/journeys.js';
import { openJourney } from '../lib/journey.js';

export async function warmUp(seq, settle) {
  try {
    const first = practicesIn(seq)[0];
    if (!first) return;
    if (insideOf(first)) await openJourney(first.from);
    else (await import('../lib/sitting.js')).createSitting(stepsOf(seq, settle), {}).prepare();
  } catch {
    /* it is asked for again in the sitting */
  }
}

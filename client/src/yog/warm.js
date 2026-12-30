// While a page that leads to a sitting is read, what that sitting is made of comes in, so it opens and begins at once.
// It stays on the phone, so this costs internet only the first time.
import { practicesIn, stepsOf } from '../../../shared/breath.js';
import { insideOf } from '../../../shared/journeys.js';
import { trackOf } from '../../../shared/joined.js';
import { breathTrack, openJourney } from '../lib/journey.js';

export async function warmUp(seq, settle) {
  try {
    const first = practicesIn(seq)[0];
    if (!first) return;
    if (insideOf(first)) await openJourney(first.from);
    else {
      const steps = stepsOf(seq, settle);
      const name = trackOf(steps.filter((x) => x.step === steps[0].step));
      const track = name && (await breathTrack(name));
      if (track) await track.first(0, null, true);
      else (await import('../lib/sitting.js')).createSitting(steps, {}).fetch();
    }
  } catch {
    /* it is asked for again in the sitting */
  }
}

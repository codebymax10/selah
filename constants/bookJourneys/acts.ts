import type { StarterJourney } from '@/constants/StarterJourneys';
import { ACTS_1_9 } from '@/constants/bookJourneys/days/acts-01-09';
import { ACTS_10_18 } from '@/constants/bookJourneys/days/acts-10-18';
import { ACTS_19_28 } from '@/constants/bookJourneys/days/acts-19-28';

// The Book of Acts, one chapter a day: the second book of the road (see
// ROAD.md). Mark ends with the women silent at the empty tomb; Acts is the
// answer, as his scared friends carry the story all the way to Rome.
export const ACTS_JOURNEY: StarterJourney = {
  key: 'book-acts',
  format: 'book',
  title: 'The Book of Acts',
  subtitle: 'His scared friends carry the story all the way to Rome, one chapter a day.',
  blurb: 'What happened next.',
  icon: 'book-outline',
  finishedLine: 'You read Acts',
  days: [...ACTS_1_9, ...ACTS_10_18, ...ACTS_19_28],
};

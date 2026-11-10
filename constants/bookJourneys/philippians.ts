import type { StarterJourney } from '@/constants/StarterJourneys';
import { PHILIPPIANS_1_4 } from '@/constants/bookJourneys/days/philippians-1-4';

// Philippians, one chapter a day: the last book of the road (see ROAD.md).
// Paul's letter from house arrest to the church that began in the Philippi
// jail, ending on "the secret" of contentment.
export const PHILIPPIANS_JOURNEY: StarterJourney = {
  key: 'book-philippians',
  format: 'book',
  title: 'Philippians',
  subtitle: 'A letter from prison, and the secret of joy, one chapter a day.',
  blurb: 'How to live it.',
  icon: 'book-outline',
  finishedLine: 'You read Philippians',
  days: PHILIPPIANS_1_4,
};

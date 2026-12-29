import type { ChapterDef } from '../types';

export const CHAPTER_06: ChapterDef = {
  id: 'chapter-06',
  number: 6,
  title: 'Above the Clouds',
  hindiTitle: 'बादलों के पार',
  location: 'Hima Peak Observatory',
  startWaypoint: '10',
  runwayStart: false,
  timeOfDay: 'early-morning',
  weather: 'snow',
  difficultyLabel: 'Expert',
  xpReward: 1250,
  rewardBadge: 'Himalayan Explorer Crest',
  rewardItem: 'Garuda Gold Story-Mode Loaner Access (Permanent pass remains Rajamudra tiered)',
  recordingTitle: 'Recording 06 — Hangar Beneath the Snow Peak',
  summary:
    'Climb through snowfall above the cloud deck toward Hima Peak to uncover Captain Aditya’s hidden mountain hangar and unlock the legendary Garuda Gold prototype for the final rescue.',
  objectives: [
    {
      id: 'ch6-shaila',
      label: 'Climb past Shaila Pass into high-altitude cloud deck',
      waypointId: '10',
      radiusM: 480,
      kind: 'waypoint',
      hint: 'Pull pitch up (+12°) and climb above 1,800m MSL.',
    },
    {
      id: 'ch6-hima',
      label: 'Reach Hima Peak Observatory & open the secret hangar',
      waypointId: '11',
      radiusM: 520,
      kind: 'scan',
      hint: 'Fly northwest along the golden mountain markers.',
    },
  ],
  introDialogueIds: ['ch6_intro_1'],
  midDialogueIds: ['ch6_mid_1'],
  outroDialogueIds: ['ch6_outro_1'],
};

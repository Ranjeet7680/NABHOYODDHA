import type { ChapterDef } from '../types';

export const CHAPTER_05: ChapterDef = {
  id: 'chapter-05',
  number: 5,
  title: 'The Lost Squadron',
  hindiTitle: 'खोया हुआ स्क्वाड्रन',
  location: 'Tara Isles & Varna Bay',
  startWaypoint: '04',
  runwayStart: false,
  timeOfDay: 'sunrise',
  weather: 'scattered-clouds',
  difficultyLabel: 'Hard',
  xpReward: 1000,
  rewardBadge: 'Squadron Leader Star',
  rewardItem: 'Wingman Escort Citation',
  recordingTitle: 'Recording 05 — The Civilian Convoy Diversion',
  summary:
    'Commander Veer reveals Aditya risked everything to guide lost civilian pilots safely home. Rendezvous with AI wingmen over Varna Bay and Tara Isles, retrieve squadron logs, and escort home.',
  objectives: [
    {
      id: 'ch5-varna',
      label: 'Rendezvous with Squadron Lead above Varna Bay',
      waypointId: '04',
      radiusM: 480,
      kind: 'formation',
      hint: 'Match airspeed and fly smoothly alongside coastal waters.',
    },
    {
      id: 'ch5-tara',
      label: 'Cross Tara Isles chain to retrieve squadron black box',
      waypointId: '05',
      radiusM: 480,
      kind: 'scan',
      hint: 'Fly southeast over Tara Isles.',
    },
    {
      id: 'ch5-beacon',
      label: 'Escort team south to Deep Beacon relay',
      waypointId: '06',
      radiusM: 480,
      kind: 'waypoint',
      hint: 'Hold tight heading west toward Deep Beacon.',
    },
  ],
  introDialogueIds: ['ch5_intro_1'],
  midDialogueIds: ['ch5_mid_1'],
  outroDialogueIds: ['ch5_outro_1'],
};

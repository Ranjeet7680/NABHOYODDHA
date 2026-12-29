import type { ChapterDef } from '../types';

export const CHAPTER_03: ChapterDef = {
  id: 'chapter-03',
  number: 3,
  title: 'Valley of Secrets',
  hindiTitle: 'रहस्यों की घाटी',
  location: 'Aranya Wood & Rudra Bend',
  startWaypoint: '01',
  runwayStart: false,
  timeOfDay: 'afternoon',
  weather: 'mountain-mist',
  difficultyLabel: 'Medium',
  xpReward: 600,
  rewardBadge: 'Valley Explorer Badge',
  rewardItem: 'Forest Camo Research Unlock (Story Badge)',
  recordingTitle: 'Recording 03 — Project Garuda Dossier',
  summary:
    'Thread the forested river valleys of Aranya Wood and Rudra Bend to restore three abandoned weather-rescue relays hidden inside the gorge.',
  objectives: [
    {
      id: 'ch3-aranya',
      label: 'Enter Aranya Wood gorge corridor',
      waypointId: '07',
      radiusM: 420,
      kind: 'waypoint',
      hint: 'Stay above canyon ridge floor.',
    },
    {
      id: 'ch3-rudra',
      label: 'Follow the river through Rudra Bend relay #2',
      waypointId: '08',
      radiusM: 420,
      kind: 'scan',
      hint: 'Follow the winding canyon river.',
    },
    {
      id: 'ch3-jal',
      label: 'Activate Relay #3 overlooking Jal Falls',
      waypointId: '09',
      radiusM: 440,
      kind: 'scan',
      hint: 'Climb smoothly toward Jal Falls waterfall mist.',
    },
  ],
  introDialogueIds: ['ch3_intro_1'],
  midDialogueIds: ['ch3_mid_1'],
  outroDialogueIds: ['ch3_outro_1'],
};

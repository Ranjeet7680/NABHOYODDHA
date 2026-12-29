import type { ChapterDef } from '../types';

export const CHAPTER_04: ChapterDef = {
  id: 'chapter-04',
  number: 4,
  title: 'Eye of the Storm',
  hindiTitle: 'तूफान की आँख',
  location: 'Jal Falls & Shaila Pass',
  startWaypoint: '08',
  runwayStart: false,
  timeOfDay: 'sunset',
  weather: 'thunderstorm',
  difficultyLabel: 'Hard',
  xpReward: 800,
  rewardBadge: 'Storm Survivor Ribbon',
  rewardItem: 'GARUDA AI Tactical Assistant Link',
  recordingTitle: 'Recording 04 — Inside the 2047 Cyclone',
  summary:
    'A lightning supercell sweeps Jal Falls and Shaila Pass, mirroring the 2047 storm. Restore three emergency beacons, recover Captain Aditya’s damaged recorder, and awaken GARUDA AI.',
  objectives: [
    {
      id: 'ch4-jal',
      label: 'Restore Emergency Beacon #1 above Jal Falls',
      waypointId: '09',
      radiusM: 440,
      kind: 'storm-beacon',
      hint: 'Use instrument horizon & heading tape in heavy rain.',
    },
    {
      id: 'ch4-shaila',
      label: 'Push through lightning at Shaila Pass to recover Black Box',
      waypointId: '10',
      radiusM: 460,
      kind: 'scan',
      hint: 'Maintain 550+ km/h over the mountain saddle.',
    },
  ],
  introDialogueIds: ['ch4_intro_1', 'ch4_intro_2'],
  midDialogueIds: ['ch4_mid_1'],
  outroDialogueIds: ['ch4_outro_1'],
};

import type { ChapterDef } from '../types';

export const CHAPTER_01: ChapterDef = {
  id: 'chapter-01',
  number: 1,
  title: 'The Last Signal',
  hindiTitle: 'अंतिम सिग्नल',
  location: 'Vayu Field & Coastal Approach',
  startWaypoint: '01',
  runwayStart: true,
  timeOfDay: 'early-morning',
  weather: 'fog',
  difficultyLabel: 'Beginner',
  xpReward: 250,
  rewardBadge: 'First Flight Story Emblem',
  rewardItem: 'Vayu Pilot Emblem & Chapter 02 Unlock',
  recordingTitle: 'Recording 01 — Abandoned Relay 2047',
  summary:
    'Ranjeet receives his father’s 12-year-old distress echo at 04:17 AM. Take off from Vayu Field, retract gear, pass three coastal training checkpoints, scan the old radio tower, and land safely.',
  objectives: [
    {
      id: 'ch1-takeoff',
      label: 'Take off from Vayu Field Runway 09 & climb past climb gate',
      waypointId: '01',
      radiusM: 420,
      kind: 'takeoff',
      hint: 'Hold W to spool engines, pull nose up smoothly after 220 km/h, press K to retract landing gear.',
    },
    {
      id: 'ch1-tower',
      label: 'Fly east and scan the abandoned coastal relay toward Setu Bridge',
      waypointId: '02',
      radiusM: 460,
      kind: 'scan',
      hint: 'Follow 090° heading to intercept the coastal signal.',
    },
    {
      id: 'ch1-return',
      label: 'Return over Vayu Field approach corridor to log the recording',
      waypointId: '01',
      radiusM: 460,
      kind: 'waypoint',
      hint: 'Turn west back toward Vayu Field (270°).',
    },
  ],
  introDialogueIds: ['ch1_intro_1', 'ch1_intro_2'],
  midDialogueIds: ['ch1_mid_1'],
  outroDialogueIds: ['ch1_outro_1'],
};

import type { ChapterDef } from '../types';

export const CHAPTER_02: ChapterDef = {
  id: 'chapter-02',
  number: 2,
  title: 'Wings of Destiny',
  hindiTitle: 'नियति के पंख',
  location: 'Setu Bridge',
  startWaypoint: '01',
  runwayStart: false,
  timeOfDay: 'golden-hour',
  weather: 'clear',
  difficultyLabel: 'Easy',
  xpReward: 400,
  rewardBadge: 'Bridge Runner Story Badge',
  rewardItem: 'Golden Wing Story Decal',
  recordingTitle: 'Recording 02 — Courage Above the Span',
  summary:
    'Recovered telemetry points to a navigation beacon left near Setu Bridge during golden hour. Thread the twin-span approach and recover Captain Aditya’s second flight log.',
  objectives: [
    {
      id: 'ch2-bridge',
      label: 'Fly 090° and pass the Setu Bridge span gate',
      waypointId: '02',
      radiusM: 380,
      kind: 'waypoint',
      hint: 'Keep steady speed and align with the golden checkpoint ring.',
    },
    {
      id: 'ch2-maya',
      label: 'Continue northeast over Maya City harbour relay',
      waypointId: '03',
      radiusM: 420,
      kind: 'scan',
      hint: 'Follow Maya City coastline beacon.',
    },
  ],
  introDialogueIds: ['ch2_intro_1'],
  midDialogueIds: ['ch2_mid_1'],
  outroDialogueIds: ['ch2_outro_1'],
};

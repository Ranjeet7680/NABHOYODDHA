import type { StoryCharacterDef } from './types';

export const STORY_CHARACTERS: Record<StoryCharacterDef['id'], StoryCharacterDef> = {
  ranjeet: {
    id: 'ranjeet',
    name: 'Ranjeet',
    callsign: 'VAYU-01',
    role: 'Lead Playable Pilot · Age 24',
    bio: 'Young SKYROOT aviator who inherits the golden Rajamudra seal after hearing his missing father’s voice over Vayu Field’s abandoned tower.',
    badgeColor: '#55E6FF',
  },
  aditya: {
    id: 'aditya',
    name: 'Captain Aditya',
    callsign: 'GARUDA-01',
    role: 'Missing Project Garuda Lead',
    bio: 'Veteran pioneer aviator who vanished in the 2047 Himalayan storm while protecting civilian crews through the Project Garuda weather rescue network.',
    badgeColor: '#FFB341',
  },
  aarya: {
    id: 'aarya',
    name: 'Aarya',
    callsign: 'TARA-02',
    role: 'Flight Engineer & Navigation Specialist',
    bio: 'Telemetry analyst at Vayu Field who decodes recovered black-box recordings and guides Vayu-01 through mountain valleys and storms.',
    badgeColor: '#43E99A',
  },
  veer: {
    id: 'veer',
    name: 'Commander Veer',
    callsign: 'GARUDA-CMD',
    role: 'Former Project Garuda Commander',
    bio: 'Veteran commander who safeguarded classified 2047 incident files before revealing Aditya’s heroic sacrifice over Tara Isles.',
    badgeColor: '#94A3B8',
  },
  'garuda-ai': {
    id: 'garuda-ai',
    name: 'GARUDA AI',
    callsign: 'RAJAMUDRA CORE',
    role: 'Experimental Aircraft Intelligence',
    bio: 'Calm protective holographic core embedded within Garuda-01 that preserved Captain Aditya’s final recording for twelve years.',
    badgeColor: '#38BDF8',
  },
  mystery: {
    id: 'mystery',
    name: 'Unknown Signal',
    callsign: 'PROJECT VAJRA',
    role: 'Classified Island Station',
    bio: 'Mysterious signal awakened after the Garuda rescue network came back online.',
    badgeColor: '#FF4848',
  },
};

export class CharacterManager {
  static getAll(): StoryCharacterDef[] {
    return Object.values(STORY_CHARACTERS);
  }

  static getById(id: StoryCharacterDef['id']): StoryCharacterDef {
    return STORY_CHARACTERS[id] ?? STORY_CHARACTERS.ranjeet;
  }
}

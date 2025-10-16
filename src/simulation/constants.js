// Available freedoms with their conflicts
export const FREEDOMS = {
  A: { description: 'Loud music', conflicts: ['B', 'F'] },
  B: { description: 'Meditation', conflicts: ['A'] },
  C: { description: 'Workshop', conflicts: ['D'] },
  D: { description: 'Garden', conflicts: ['C'] },
  E: { description: 'Visual arts', conflicts: [] },
  F: { description: 'Study', conflicts: ['A'] }
};

export const COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD',
  '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9', '#F8C471', '#82E0AA',
  '#F1948A', '#85C1E9', '#D7BDE2', '#F9E79F', '#A9DFBF', '#E59866'
];

// Simulation constants
export const SIMULATION_CONFIG = {
  INITIAL_POPULATION: 300,
  CONFLICT_DISTANCE: 15,
  CONFLICTS_PER_ROTATION: 0.1,
  MERGE_COOLDOWN: 5,
  RESOLUTION_COOLDOWN: 3,
  SECESSION_HAPPINESS_THRESHOLD: 0.6,
  SECESSION_COOLDOWN: 5,
  SECESSION_MIN_MEMBERS: 3,
  SECESSION_FORMATION_CHANCE: 0.3, // 30% chance per rotation
  MAX_MOVEMENT_DURATION: 10
};

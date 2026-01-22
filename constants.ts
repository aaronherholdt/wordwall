export const CANVAS_ASPECT_RATIO = 9 / 16; // Mobile portrait focus
export const PADDLE_WIDTH_RATIO = 0.25;
export const PADDLE_HEIGHT_RATIO = 0.02;
export const BALL_RADIUS_RATIO = 0.015;
export const BALL_SPEED_BASE = 0.008;
export const BRICK_ROWS = 6;
export const BRICK_COLS = 5;

// ASMR Palette
export const COLORS = {
  background: '#0f172a',
  paddle: '#38bdf8', // Sky blue
  ball: '#f472b6', // Pink
  text: '#f8fafc',
  brickDefault: '#475569', // Slate
  brickTarget: '#a855f7', // Purple
  brickHit: '#fbbf24', // Amber
  particles: ['#22d3ee', '#818cf8', '#e879f9', '#fb7185']
};

export const DIFFICULTY_CONFIG = {
  BEGINNER: {
    label: 'Starters (Ages 3-5)',
    description: 'Short vowels and simple words.',
    prompt: 'Generate a simple CVC (Consonant-Vowel-Consonant) word and a simple sentence with that word missing. E.g., Word: "CAT", Sentence: "The ___ sat on the mat." Return JSON.'
  },
  INTERMEDIATE: {
    label: 'Learners (Ages 5-7)',
    description: 'Blends and longer sounds.',
    prompt: 'Generate a 4-5 letter word with blends (like ST, BL, CH) and a sentence with that word missing. Return JSON.'
  },
  ADVANCED: {
    label: 'Readers (Ages 7+)',
    description: 'Sight words and complex vowels.',
    prompt: 'Generate a sight word or complex vowel word (5-7 letters) and a sentence with that word missing. Return JSON.'
  }
};
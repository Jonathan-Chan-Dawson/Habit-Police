export type Recruit = {
  id: string;
  name: string;
  level: number;
  xp: number; // 0-100, progress toward the next level
  focus: string;
  motto: string;
  lastTrained: string;
};

// Sample data for building the screen. The real data will come from the backend.
export const fakeRecruits: Recruit[] = [
  {
    id: '1',
    name: 'Hydration Cadet',
    level: 2,
    xp: 60,
    focus: 'Health',
    motto: 'Drink water, stay sharp.',
    lastTrained: 'today',
  },
  {
    id: '2',
    name: 'Study Rookie',
    level: 1,
    xp: 25,
    focus: 'School',
    motto: 'Ten minutes is a start.',
    lastTrained: 'yesterday',
  },
  {
    id: '3',
    name: 'Early Bird Officer',
    level: 3,
    xp: 80,
    focus: 'Routine',
    motto: 'Up before the criminals.',
    lastTrained: 'today',
  },
  {
    id: '4',
    name: 'Stretch Sergeant',
    level: 1,
    xp: 10,
    focus: 'Health',
    motto: 'Loosen up, lock in.',
    lastTrained: '3 days ago',
  },
];
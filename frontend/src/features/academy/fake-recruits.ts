export type Recruit = {
  id: string;
  name: string;
  habit: string;
  emoji: string;
  streak: number;
  checkedInToday: boolean;
  isNew?: boolean;
};

// Sample data for building the screen. The real data will come from the backend.
export const fakeRecruits: Recruit[] = [
  { id: '1', name: 'Cadet Sprint', habit: 'Morning walk', emoji: '🏃', streak: 6, checkedInToday: true },
  { id: '2', name: 'Cadet Bookworm', habit: 'Reading', emoji: '📚', streak: 4, checkedInToday: false },
  { id: '3', name: 'Cadet Splash', habit: 'Drinking water', emoji: '💧', streak: 3, checkedInToday: false },
  {
    id: '4',
    name: 'Cadet Lights Out',
    habit: 'Sleeping before 11 pm',
    emoji: '😴',
    streak: 1,
    checkedInToday: true,
    isNew: true,
  },
];

export const weeklyGoal = { daysDone: 5, daysTotal: 7 };
export const rankedUpThisWeek = 2;
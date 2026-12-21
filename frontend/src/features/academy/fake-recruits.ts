export type Recruit = {
  id: string;
  name: string;
  level: number;
  motto: string;
};

export const fakeRecruits: Recruit[] = [
  { id: '1', name: 'Hydration Cadet', level: 2, motto: 'Drink water, stay sharp.' },
  { id: '2', name: 'Study Rookie', level: 1, motto: 'Ten minutes is a start.' },
  { id: '3', name: 'Early Bird Officer', level: 3, motto: 'Up before the criminals.' },
];
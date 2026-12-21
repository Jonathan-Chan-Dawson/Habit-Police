export type Rank = {
  name: string;
  minStreak: number;
  badge: string;
};

export const ranks: Rank[] = [
  { name: 'Recruit', minStreak: 0, badge: '•' },
  { name: 'Private', minStreak: 2, badge: '▲' },
  { name: 'Corporal', minStreak: 4, badge: '▲▲' },
  { name: 'Sergeant', minStreak: 6, badge: '▲▲▲' },
  { name: 'Lieutenant', minStreak: 10, badge: '▲▲▲▲' },
];

export function getRank(streak: number): Rank {
  let current = ranks[0];
  for (const rank of ranks) {
    if (streak >= rank.minStreak) {
      current = rank;
    }
  }
  return current;
}

export function getNextRank(streak: number): Rank | undefined {
  return ranks.find((rank) => rank.minStreak > streak);
}
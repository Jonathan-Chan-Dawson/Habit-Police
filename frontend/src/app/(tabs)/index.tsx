import { DailyPlanner } from '@/features/daily/planner';
import Headquarters from '@/features/hq/headquarters';
import { useSession } from '@/features/session';

export default function Home() {
  const { plannerHome } = useSession();
  return plannerHome ? <DailyPlanner /> : <Headquarters />;
}

import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { getDemoRole } from '@/lib/session';
import { getDashboardData } from '@/lib/treasury-service';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const role = await getDemoRole();
  const dashboardData = getDashboardData();

  return <DashboardShell initialData={dashboardData} initialRole={role} />;
}

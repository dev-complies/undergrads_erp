import { requirePermission } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { forecastEmployeeWorkload } from "@/lib/ai/workload-forecasting";
import { ForecastingClient } from "@/components/ai/forecasting-client";

export default async function ForecastingPage() {
  const session = await requirePermission("employees.read");
  const store = await getWorkspaceData(session);

  const activeEmployees = store.employees.filter(
    (e) => e.employment_status !== "terminated"
  );
  const initialForecasts = activeEmployees.map((emp) =>
    forecastEmployeeWorkload(emp, store.departments, 14)
  );

  return <ForecastingClient initialForecasts={initialForecasts} />;
}

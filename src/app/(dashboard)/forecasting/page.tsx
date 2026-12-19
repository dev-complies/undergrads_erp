import { requirePermission } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo/store";
import { forecastEmployeeWorkload } from "@/lib/ai/workload-forecasting";
import { ForecastingClient } from "@/components/ai/forecasting-client";

export default async function ForecastingPage() {
  await requirePermission("employees.read");
  const store = getDemoStore();

  const activeEmployees = store.employees.filter(
    (e) => e.employment_status !== "terminated"
  );
  const initialForecasts = activeEmployees.map((emp) =>
    forecastEmployeeWorkload(emp, store.departments, 14)
  );

  return <ForecastingClient initialForecasts={initialForecasts} />;
}

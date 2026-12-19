import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { getWorkspaceData } from "@/lib/data/workspace";
import { forecastEmployeeWorkload } from "@/lib/ai/workload-forecasting";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "employees.read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const horizonParam = Number(searchParams.get("horizon") ?? "14");
  const horizon: 7 | 14 | 30 =
    horizonParam === 7 ? 7 : horizonParam === 30 ? 30 : 14;

  const store = await getWorkspaceData(session);
  const activeEmployees = store.employees.filter(
    (e) => e.employment_status !== "terminated"
  );

  const forecasts = activeEmployees.map((emp) =>
    forecastEmployeeWorkload(emp, store.departments, horizon)
  );

  return NextResponse.json({ horizon, forecasts });
}

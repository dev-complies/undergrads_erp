import { describe, expect, it } from "vitest";
import {
  fitLinearRegression,
  forecastEmployeeWorkload,
} from "@/lib/ai/workload-forecasting";
import {
  buildAuthorizedVectorIndex,
  searchVectorIndex,
} from "@/lib/ai/rag-engine";
import { DEMO_ROLES } from "@/lib/demo/seed-data";
import { getDemoStore } from "@/lib/demo/store";
import type { SessionContext } from "@/types/database";

describe("AI/ML Workload Forecasting", () => {
  it("fits OLS linear regression accurately on linear sequence", () => {
    const { intercept, slope, rSquared } = fitLinearRegression([2, 4, 6, 8, 10]);
    expect(intercept).toBeCloseTo(2, 5);
    expect(slope).toBeCloseTo(2, 5);
    expect(rSquared).toBeCloseTo(1, 5);
  });

  it("generates 21 historical + 14 forecast points with risk classification", () => {
    const store = getDemoStore();
    const forecast = forecastEmployeeWorkload(
      store.employees[0],
      store.departments,
      14
    );
    expect(forecast.series).toHaveLength(35);
    expect(forecast.projectedUtilizationPct).toBeGreaterThan(0);
    expect(["low", "moderate", "high"]).toContain(forecast.burnoutRisk);
  });
});

describe("AI-Powered RAG Vector Search", () => {
  it("retrieves matching skill records and respects RBAC scope", () => {
    const store = getDemoStore();
    const associateRole = DEMO_ROLES.find((r) => r.slug === "associate")!;
    const assocSession: SessionContext = {
      user_id: "emp-8",
      membership_id: "mem-8",
      organization_id: store.organization.id,
      email: "devika@undergradsmedia.com",
      full_name: "Devika Sharma",
      avatar_url: null,
      employee_id: "emp-8",
      role: associateRole,
      permissions: associateRole.permissions,
      is_demo: true,
    };

    const index = buildAuthorizedVectorIndex(store, assocSession);
    // Associate should NOT have audit_logs or roles indexed
    expect(index.some((d) => d.entityType === "audit")).toBe(false);
    expect(index.some((d) => d.entityType === "role")).toBe(false);

    const hits = searchVectorIndex(index, "Next.js TypeScript PostgreSQL", 3);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].title).toContain("Siddharth Joshi");
  });
});

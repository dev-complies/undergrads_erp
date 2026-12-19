"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EmployeeForecastSummary } from "@/lib/ai/workload-forecasting";

interface ForecastingClientProps {
  initialForecasts: EmployeeForecastSummary[];
}

export function ForecastingClient({
  initialForecasts,
}: ForecastingClientProps) {
  const [horizon, setHorizon] = React.useState<7 | 14 | 30>(14);
  const [forecasts, setForecasts] =
    React.useState<EmployeeForecastSummary[]>(initialForecasts);
  const [selectedId, setSelectedId] = React.useState<string>(
    initialForecasts[0]?.employeeId ?? ""
  );
  const [loading, setLoading] = React.useState(false);

  const selected =
    forecasts.find((f) => f.employeeId === selectedId) ?? forecasts[0];

  async function handleHorizonChange(next: 7 | 14 | 30) {
    setHorizon(next);
    setLoading(true);
    try {
      const res = await fetch(`/api/ai/forecasting?horizon=${next}`);
      if (res.ok) {
        const data = await res.json();
        setForecasts(data.forecasts);
      }
    } finally {
      setLoading(false);
    }
  }

  const highRiskCount = forecasts.filter(
    (f) => f.burnoutRisk === "high"
  ).length;
  const avgUtil =
    forecasts.length > 0
      ? Math.round(
          forecasts.reduce((s, f) => s + f.projectedUtilizationPct, 0) /
            forecasts.length
        )
      : 0;

  // Build crisp SVG time-series chart dimensions
  const chartW = 720;
  const chartH = 220;
  const padX = 34;
  const padY = 20;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padY * 2;

  const series = selected?.series ?? [];
  const maxVal = Math.max(
    10,
    ...series.map((p) => Math.max(p.upperBound, p.actualHours ?? 0, p.capacityHours))
  );

  const xAt = (idx: number) =>
    series.length > 1
      ? padX + (idx / (series.length - 1)) * plotW
      : padX;
  const yAt = (val: number) =>
    padY + plotH - (Math.min(val, maxVal) / maxVal) * plotH;

  const predictedPath = series
    .map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(p.predictedHours).toFixed(1)}`)
    .join(" ");

  const actualPoints = series
    .map((p, i) => ({ p, i }))
    .filter((item) => item.p.actualHours !== null);
  const actualPath = actualPoints
    .map(
      ({ p, i }, idx) =>
        `${idx === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(
          p.actualHours ?? 0
        ).toFixed(1)}`
    )
    .join(" ");

  const confidenceArea =
    series.length > 1
      ? [
          ...series.map(
            (p, i) =>
              `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(
                p.upperBound
              ).toFixed(1)}`
          ),
          ...[...series]
            .reverse()
            .map(
              (p, rIdx) =>
                `L${xAt(series.length - 1 - rIdx).toFixed(1)},${yAt(
                  p.lowerBound
                ).toFixed(1)}`
            ),
          "Z",
        ].join(" ")
      : "";

  const forecastStartIdx = series.findIndex((p) => p.actualHours === null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Workload Forecasting"
        description="Time-series OLS linear regression with day-of-week seasonality and 90% confidence intervals"
        actions={
          <div className="flex items-center gap-1 rounded-full border border-border bg-surface p-1 text-xs">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleHorizonChange(d)}
                className={`rounded-full px-3 py-1 font-medium transition-colors cursor-pointer ${
                  horizon === d
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {d}d Horizon
              </button>
            ))}
          </div>
        }
      />

      {/* Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-border bg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Avg Projected Utilization</span>
            <BarChart3 className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="font-display text-2xl font-semibold">{avgUtil}%</div>
          <p className="text-[11px] text-subtle-foreground">
            Next {horizon} days across {forecasts.length} active members
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>High Burnout Risk</span>
            <AlertTriangle className="h-3.5 w-3.5 text-danger" />
          </div>
          <div className="font-display text-2xl font-semibold">
            {highRiskCount}
          </div>
          <p className="text-[11px] text-subtle-foreground">
            Members projected ≥ 98% capacity
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Regression Model Fit</span>
            <Activity className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="font-display text-2xl font-semibold">
            R² = {selected?.rSquared ?? 0}
          </div>
          <p className="text-[11px] text-subtle-foreground">
            OLS deseasonalized trend · {loading ? "Updating..." : "Live"}
          </p>
        </div>
      </div>

      {/* Interactive Time-Series Chart */}
      {selected && (
        <Card className="rounded-2xl">
          <CardHeader className="flex-col sm:flex-row sm:items-center sm:justify-between gap-3 space-y-0">
            <div>
              <CardTitle>
                {selected.fullName} — {horizon}-Day Workload Forecast
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                {selected.designation} · {selected.departmentName} ·{" "}
                {selected.weeklyCapacityHours}h/wk capacity
              </p>
            </div>
            <div className="w-full sm:w-64">
              <Select value={selected.employeeId} onValueChange={setSelectedId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {forecasts.map((f) => (
                    <SelectItem key={f.employeeId} value={f.employeeId}>
                      {f.fullName} ({f.projectedUtilizationPct}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full min-w-[540px] h-auto"
                role="img"
                aria-label={`Workload forecast chart for ${selected.fullName}`}
              >
                {/* Horizontal gridlines */}
                {[0, 4, 8, 10].map((hr) => (
                  <g key={hr}>
                    <line
                      x1={padX}
                      x2={chartW - padX}
                      y1={yAt(hr)}
                      y2={yAt(hr)}
                      stroke="currentColor"
                      className="text-border"
                      strokeDasharray={hr === 8 ? "4 3" : undefined}
                    />
                    <text
                      x={6}
                      y={yAt(hr) + 3}
                      className="fill-subtle-foreground text-[9px] font-mono"
                    >
                      {hr}h
                    </text>
                  </g>
                ))}

                {/* Forecast Horizon Divider */}
                {forecastStartIdx > 0 && (
                  <g>
                    <line
                      x1={xAt(forecastStartIdx)}
                      x2={xAt(forecastStartIdx)}
                      y1={padY}
                      y2={chartH - padY}
                      stroke="currentColor"
                      className="text-primary/40"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={xAt(forecastStartIdx) + 5}
                      y={padY + 10}
                      className="fill-primary text-[9px] font-medium"
                    >
                      Forecast →
                    </text>
                  </g>
                )}

                {/* 90% Confidence Band */}
                {confidenceArea && (
                  <path
                    d={confidenceArea}
                    fill="currentColor"
                    className="text-primary/12"
                  />
                )}

                {/* Regression Trend Prediction */}
                <path
                  d={predictedPath}
                  fill="none"
                  stroke="currentColor"
                  className="text-primary"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                />

                {/* Historical Actual Hours */}
                <path
                  d={actualPath}
                  fill="none"
                  stroke="currentColor"
                  className="text-foreground"
                  strokeWidth={2}
                />
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs">
              <div className="flex items-center gap-4 text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 bg-foreground inline-block" />
                  Historical Actual
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 border-b-2 border-dashed border-primary inline-block" />
                  Regression Forecast
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-4 rounded-xs bg-primary/20 inline-block" />
                  90% Confidence Band
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 font-medium">
                  {selected.trendSlopePerWeek >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5 text-warning" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5 text-success" />
                  )}
                  {selected.trendSlopePerWeek >= 0 ? "+" : ""}
                  {selected.trendSlopePerWeek}h/wk slope
                </span>
                <Badge
                  variant={
                    selected.burnoutRisk === "high"
                      ? "danger"
                      : selected.burnoutRisk === "moderate"
                      ? "warning"
                      : "success"
                  }
                  className="capitalize"
                >
                  {selected.burnoutRisk} risk ({selected.projectedUtilizationPct}%)
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Team Forecast Table */}
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted/50 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-2.5">Employee</th>
              <th className="px-4 py-2.5">Department</th>
              <th className="px-4 py-2.5">Avg Actual</th>
              <th className="px-4 py-2.5">Forecasted</th>
              <th className="px-4 py-2.5">Trend / Wk</th>
              <th className="px-4 py-2.5">Utilization</th>
              <th className="px-4 py-2.5">Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-[13px]">
            {forecasts.map((f) => (
              <tr
                key={f.employeeId}
                onClick={() => setSelectedId(f.employeeId)}
                className={`cursor-pointer transition-colors hover:bg-muted/40 ${
                  f.employeeId === selected?.employeeId ? "bg-primary-subtle/35" : ""
                }`}
              >
                <td className="px-4 py-2.5 font-medium text-foreground">
                  {f.fullName}{" "}
                  <span className="font-mono text-[11px] text-subtle-foreground">
                    {f.employeeCode}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">
                  {f.departmentName}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs">
                  {f.avgHistoricalHours}h/d
                </td>
                <td className="px-4 py-2.5 font-mono text-xs">
                  {f.forecastedDailyHours}h/d
                </td>
                <td className="px-4 py-2.5 font-mono text-xs">
                  {f.trendSlopePerWeek >= 0 ? "+" : ""}
                  {f.trendSlopePerWeek}h
                </td>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                  {f.projectedUtilizationPct}%
                </td>
                <td className="px-4 py-2.5">
                  <Badge
                    variant={
                      f.burnoutRisk === "high"
                        ? "danger"
                        : f.burnoutRisk === "moderate"
                        ? "warning"
                        : "success"
                    }
                    className="capitalize"
                  >
                    {f.burnoutRisk}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

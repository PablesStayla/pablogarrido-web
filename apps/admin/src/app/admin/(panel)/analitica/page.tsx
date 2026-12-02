import type { Metadata } from "next";
import {
  buildAnalyticsMetrics,
  labelSectionRow,
} from "@/components/admin/analytics/analytics-format";
import { AnalyticsBanners } from "@/components/admin/analytics/analytics-panels";
import {
  CampaignsSection,
  ConversionActions,
  FunnelSection,
  MetricsGrid,
  PrivacyNote,
  RankingsGrid,
  ScrollmapSection,
  VisitsSection,
  VitalsSection,
} from "@/components/admin/analytics/analytics-sections";
import { AnalyticsDateRangePicker } from "@/components/admin/analytics-date-range";
import { AssistantObservabilityPanel } from "@/components/admin/assistant-observability-panel";
import { requireAdminPage } from "@/lib/admin-session";
import { resolveAnalyticsDateWindow } from "@/lib/analytics/date-range";
import { getAnalyticsReport } from "@/lib/analytics/report";
import { chileDay } from "@/lib/chile-time";
import { getProjects } from "@/lib/data";

export const metadata: Metadata = { title: "Analítica", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type DateWindow = ReturnType<typeof resolveAnalyticsDateWindow>;

function AnalyticsHeader({ window, todayChile }: { window: DateWindow; todayChile: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="text-xs tracking-widest text-accent uppercase">Audiencia y oportunidades</p>
        <h1 className="mt-2 font-serif text-3xl">Analítica</h1>
        <p className="mt-2 text-sm text-muted">
          Qué atrae interés y qué lleva al contacto profesional.
        </p>
      </div>
      <AnalyticsDateRangePicker
        initialFrom={window.from}
        initialTo={window.to}
        maxDate={todayChile}
        isCustom={window.isCustom}
      />
    </div>
  );
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; days?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const now = Date.now();
  const window = resolveAnalyticsDateWindow(params, now);
  const todayChile = chileDay(now);
  const [report, projects] = await Promise.all([
    getAnalyticsReport({ start: window.start, end: window.end }, now),
    getProjects(),
  ]);
  const sectionRows = report.sections.map((item) => ({
    ...item,
    label: labelSectionRow(item.label, projects),
  }));

  return (
    <>
      <AnalyticsHeader window={window} todayChile={todayChile} />
      <AnalyticsBanners
        from={window.from}
        to={window.to}
        days={window.days}
        hasViews={Boolean(report.current.views)}
      />
      <MetricsGrid metrics={buildAnalyticsMetrics(report)} />
      <VisitsSection daily={report.daily} />
      <FunnelSection funnel={report.funnel} />
      <ConversionActions actions={report.actions} />
      <RankingsGrid report={report} sectionRows={sectionRows} />
      <CampaignsSection campaigns={report.campaigns} />
      <ScrollmapSection scrollmap={report.scrollmap} />
      <VitalsSection report={report} />
      <AssistantObservabilityPanel data={report.assistant} />
      <PrivacyNote />
    </>
  );
}

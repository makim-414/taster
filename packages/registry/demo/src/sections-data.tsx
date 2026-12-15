import * as React from 'react'
import {
  ActivityCard,
  BarChart,
  BenchmarkCard,
  ContributionHeatmap, type HeatmapDay,
  Gauge,
  LinkedStat,
  Meter,
  MiniBars,
  PlanSteps, type PlanStep,
  RoadmapTimeline, type RoadmapPeriod,
  SetupChecklist, type ChecklistTask,
  Sparkline,
  WidgetGrid, type Widget,
} from '../../src'
import { ONLY } from './stage'

// Demo sections for the dashboard and planning pieces written after the owner's 21st.dev bookmarks. Same wrapper as
// sections.tsx: one data-registry-id per entry. Every number here is sample data with a stated period.
function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  if (ONLY) return ONLY === id ? <section data-registry-id={id} className="min-w-0"><div className="min-w-0">{children}</div></section> : null
  return (
    <section data-registry-id={id} className="mb-12 min-w-0">
      <div className="mb-4 flex items-baseline gap-3">
        <h2 className="text-title font-semibold tracking-tight">{title}</h2>
        <code className="text-caption text-text-subtle">{id}</code>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

const HOURS = [3, 2, 1, 1, 0, 1, 4, 9, 14, 18, 21, 17, 15, 19, 22, 20, 16, 12, 9, 7, 6, 5, 4, 6].map((value, h) => ({
  label: `${String(h).padStart(2, '0')}:00`,
  value,
}))

function MiniBarsDemo() {
  return (
    <div className="flex max-w-md flex-col gap-2 pt-10">
      <p id="mini-bars-name" className="text-sm text-text-muted">
        Builds per hour, today
      </p>
      <MiniBars data={HOURS} aria-labelledby="mini-bars-name" format={(n) => `${n} ${n === 1 ? 'build' : 'builds'}`} />
    </div>
  )
}

const WEEK = [
  { label: 'Mon', value: 5.5 },
  { label: 'Tue', value: 6.2 },
  { label: 'Wed', value: 4.1 },
  { label: 'Thu', value: 7 },
  { label: 'Fri', value: 5 },
  { label: 'Sat', value: 2.1 },
  { label: 'Sun', value: 1.4 },
]

function ActivityDemo() {
  return (
    <ActivityCard
      className="max-w-md"
      title="Focus time, 3 to 9 March 2026"
      value="31 h 18 min"
      delta={{ value: '2 h 05 min', dir: 'up' }}
      sub="vs the week before"
      data={WEEK}
      highlight={3}
      format={(n) => `${n} h`}
      chartLabel="Focus time by day"
      facts={[
        { label: 'Busiest day', value: 'Thu, 7 h' },
        { label: 'Daily average', value: '4 h 28 min' },
        { label: 'In meetings', value: '9 h 40 min' },
      ]}
    />
  )
}

function BenchmarkDemo() {
  return (
    <BenchmarkCard
      className="max-w-xl"
      title="Median page load, March 2026"
      entries={[
        { name: 'Your store', value: 1.8, you: true },
        { name: 'Competitor A', value: 2.1 },
        { name: 'Competitor B', value: 2.9 },
        { name: 'Competitor C', value: 1.5 },
        { name: 'Competitor D', value: 3.4 },
      ]}
      benchmark={{ label: 'Industry median', value: 2.4 }}
      lowerIsBetter
      format={(n) => `${n.toFixed(1)} s`}
      verdict="Faster than three of four competitors and 0.6 s under the industry median."
      source="Field data, last 28 days"
    />
  )
}

function LinkedStatDemo() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <LinkedStat
        label="Active accounts"
        value="2,418"
        delta={{ value: '4.2%', dir: 'up' }}
        sub="vs February"
        data={[2120, 2160, 2150, 2210, 2260, 2240, 2310, 2350, 2330, 2390, 2418]}
        href="#blocks/linked-stat"
      />
      <LinkedStat
        label="Monthly recurring revenue"
        value="$48,210"
        delta={{ value: '6.1%', dir: 'up' }}
        sub="vs February"
        data={[41200, 42100, 42900, 43100, 44800, 45200, 45900, 46800, 47300, 48210]}
        href="#blocks/linked-stat"
      />
      <LinkedStat
        label="Accounts that cancelled"
        value="37"
        delta={{ value: '5', dir: 'down', neutral: true }}
        sub="vs February"
        data={[44, 41, 46, 42, 39, 40, 38, 41, 37]}
        href="#blocks/linked-stat"
      />
    </div>
  )
}

function GaugeDemo() {
  return (
    <div className="grid max-w-2xl gap-8 sm:grid-cols-2">
      <Gauge label="Accessibility score" value={86} thresholds={[90]} caption="Target 90, checked 9 March" className="mx-auto" />
      <Gauge label="Monthly build minutes" value={72} format={(n) => `${n}%`} caption="2,160 of 3,000 minutes, resets 1 April" className="mx-auto" />
    </div>
  )
}

const WIDGETS: Widget[] = [
  {
    id: 'revenue',
    title: 'Revenue, last 30 days',
    span: 2,
    content: (
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-h2 font-semibold tabular-nums text-text">$48,210</p>
          <p className="mt-1 text-label text-text-muted">1 to 30 March 2026</p>
        </div>
        <Sparkline label="Revenue, up 6 percent this month" data={[41, 42, 43, 43, 45, 45, 46, 47, 47, 48]} width={180} height={40} />
      </div>
    ),
  },
  {
    id: 'seats',
    title: 'Seats',
    content: <Meter label="Seats in use" value={14} max={20} caption="6 seats left on this plan." />,
  },
  {
    id: 'channels',
    title: 'Sign ups by channel',
    content: (
      <BarChart
        label="Sign ups by channel, March"
        height={120}
        data={[
          { label: 'Search', value: 412 },
          { label: 'Direct', value: 260 },
          { label: 'Partners', value: 180 },
          { label: 'Social', value: 96 },
        ]}
      />
    ),
  },
  {
    id: 'incidents',
    title: 'Open incidents',
    content: (
      <ul className="flex flex-col gap-2 text-sm">
        <li className="flex justify-between gap-3"><span className="text-text">Slow exports</span><span className="tabular-nums text-text-muted">2 h</span></li>
        <li className="flex justify-between gap-3"><span className="text-text">Webhook retries</span><span className="tabular-nums text-text-muted">5 h</span></li>
      </ul>
    ),
  },
  {
    id: 'storage',
    title: 'Storage',
    content: <Meter label="Files" value={7.2} max={10} format={(n) => `${n} GB`} thresholds={[8]} />,
  },
]

function WidgetGridDemo() {
  const [order, setOrder] = React.useState<string[]>([])
  return (
    <div className="flex flex-col gap-3">
      <WidgetGrid widgets={WIDGETS} onOrderChange={setOrder} />
      <p className="text-label text-text-subtle">{order.length ? `Saved order: ${order.join(', ')}` : 'Drag a grip, or focus it and press Space, to move a panel.'}</p>
    </div>
  )
}

// One year of sample deploy counts, the same on every load: fewer at weekends, a quiet week at the turn of the year.
function sampleDays(): HeatmapDay[] {
  const out: HeatmapDay[] = []
  let seed = 11
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const end = Date.UTC(2026, 2, 31)
  for (let t = Date.UTC(2025, 3, 1); t <= end; t += 86400000) {
    const d = new Date(t)
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6
    const holiday = (d.getUTCMonth() === 11 && d.getUTCDate() > 22) || (d.getUTCMonth() === 0 && d.getUTCDate() < 3)
    const r = rand()
    const recent = end - t < 9 * 86400000
    const count = holiday ? 0 : recent ? 1 + Math.round(r * 4) : weekend ? (r > 0.75 ? 1 : 0) : r < 0.12 ? 0 : Math.round(1 + r * r * 9)
    out.push({ date: d.toISOString().slice(0, 10), count })
  }
  return out
}
const DAYS = sampleDays()

function HeatmapDemo() {
  return <ContributionHeatmap days={DAYS} label="Deploys, April 2025 to March 2026" unit={['deploy', 'deploys']} className="pt-6" />
}

const PLAN: PlanStep[] = [
  { id: 'p1', title: 'Read the March sales export', status: 'done', duration: '4 s' },
  { id: 'p2', title: 'Find the stores with late deliveries', status: 'done', duration: '12 s' },
  {
    id: 'p3',
    title: 'Compare supplier lead times',
    status: 'running',
    detail: 'Matching 1,204 orders to their suppliers.',
    tools: [
      { id: 't1', status: 'done', title: 'Queried the orders table', summary: '1,204 rows' },
      { id: 't2', status: 'running', title: 'Reading the supplier notes' },
    ],
  },
  { id: 'p4', title: 'Draft a summary with the three slowest suppliers', status: 'pending' },
  { id: 'p5', title: 'Ask before emailing any supplier', status: 'pending' },
]

function PlanDemo() {
  return <PlanSteps className="max-w-xl" title="Plan for late deliveries" steps={PLAN} elapsed="38 s so far" onStop={() => {}} />
}

const ROADMAP: RoadmapPeriod[] = [
  {
    id: 'q3',
    label: 'Q3 2025',
    status: 'done',
    items: [
      { id: 'r1', title: 'Shared reports', description: 'Send a link that opens the same view.' },
      { id: 'r2', title: 'CSV import' },
    ],
  },
  {
    id: 'q4',
    label: 'Q4 2025',
    status: 'done',
    items: [{ id: 'r3', title: 'Roles and permissions', description: 'Viewer, editor and owner per workspace.' }],
  },
  {
    id: 'q1',
    label: 'Q1 2026',
    status: 'now',
    items: [
      { id: 'r4', title: 'Scheduled exports', description: 'Daily or weekly, to email or a bucket.' },
      { id: 'r5', title: 'Audit log', href: '#blocks/roadmap-timeline' },
    ],
  },
  {
    id: 'q2',
    label: 'Q2 2026',
    status: 'next',
    items: [{ id: 'r6', title: 'Single sign-on', description: 'SAML and OIDC, on the Business plan.' }],
  },
]

const TASKS: ChecklistTask[] = [
  { id: 'c1', title: 'Create your workspace', done: true },
  { id: 'c2', title: 'Invite your team', done: true },
  {
    id: 'c3',
    title: 'Connect a data source',
    description: 'Reports fill in as soon as the first sync finishes, usually within ten minutes.',
    done: false,
    action: { label: 'Connect a source', href: '#blocks/setup-checklist' },
  },
  { id: 'c4', title: 'Build your first report', description: 'Start from a template or a blank page.', done: false, action: { label: 'Open templates', href: '#blocks/setup-checklist' } },
  { id: 'c5', title: 'Turn on the weekly email', description: 'A summary every Monday at 9:00.', done: false, action: { label: 'Turn on', onClick: () => {} } },
]

export function DataSections() {
  return (
    <>
      <Section id="blocks/mini-bars" title="Mini bars"><MiniBarsDemo /></Section>
      <Section id="blocks/activity-card" title="Activity card"><ActivityDemo /></Section>
      <Section id="blocks/benchmark-card" title="Benchmark card"><BenchmarkDemo /></Section>
      <Section id="blocks/linked-stat" title="Linked stat"><LinkedStatDemo /></Section>
      <Section id="blocks/gauge" title="Gauge"><GaugeDemo /></Section>
      <Section id="blocks/widget-grid" title="Widget grid"><WidgetGridDemo /></Section>
      <Section id="blocks/contribution-heatmap" title="Contribution heatmap"><HeatmapDemo /></Section>
      <Section id="chat/plan-steps" title="Plan steps"><PlanDemo /></Section>
      <Section id="blocks/roadmap-timeline" title="Roadmap timeline"><RoadmapTimeline periods={ROADMAP} /></Section>
      <Section id="blocks/setup-checklist" title="Setup checklist"><SetupChecklist className="max-w-md" title="Get started" tasks={TASKS} /></Section>
    </>
  )
}

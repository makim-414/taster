import * as React from 'react'
import {
  CodeSteps, type CodeStep,
  DockNav, type DockItem,
  HoverPreviewList, type PreviewItem,
  IntegrationWheel, type WheelTool,
  LogStream, type LogLine,
  QuickToggles, type QuickToggle, type QuickLevel,
  QuoteOrbit, type OrbitQuote,
  ScratchReveal,
  ScrubStat, type ScrubPoint,
  SignInCard,
} from '../../src'
import { plate } from './placeholder'
import { ONLY } from './stage'

// Demo sections for the second batch written after the owner's 21st.dev bookmarks. Same wrapper as sections.tsx:
// one data-registry-id per entry. Names, numbers and logs are sample data.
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

// One stroke weight, one set: 24px grid, 1.75 stroke, round ends.
function Glyph({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

const G = {
  wifi: 'M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 19.5h.01',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
  pin: 'M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  plane: 'M10.5 21v-6.5L3 17v-2l7.5-5V4.5a1.5 1.5 0 0 1 3 0V10l7.5 5v2l-7.5-2.5V21l-1.5-1Z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  sound: 'M11 5 6 9H2v6h4l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3V10.5Z',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  image: 'M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15.5 9.5h.01',
  folder: 'M3 6.5h6l2 2.5h10V19H3z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15.1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6V4.5a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
  branch: 'M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 9a9 9 0 0 1-9 9',
  chat: 'M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12Z',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  ticket: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Z',
  doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
}

function SignInDemo() {
  const [error, setError] = React.useState<string | undefined>()
  return (
    <SignInCard
      description="Use the account you set up for your team."
      providers={[
        { id: 'google', label: 'Continue with Google', onClick: () => {} },
        { id: 'github', label: 'Continue with GitHub', onClick: () => {} },
      ]}
      lastUsed="github"
      methods={['password', 'link']}
      forgot={{ label: 'Forgot password?', href: '#blocks/sign-in-card' }}
      error={error}
      onSubmit={(v) => setError(v.email ? undefined : 'Enter the email address you signed up with.')}
      footer={
        <>
          No account yet?{' '}
          <a href="#blocks/sign-in-card" className="text-text underline underline-offset-4">
            Create one
          </a>
        </>
      }
    />
  )
}

const BALANCE: ScrubPoint[] = [
  1820, 1835, 1828, 1860, 1902, 1890, 1915, 1948, 1932, 1971, 2010, 1996, 2042, 2088, 2064, 2101, 2140, 2118, 2096, 2125, 2159, 2190, 2172, 2205, 2240, 2226, 2251, 2238,
].map((value, i) => ({ label: `${i + 1} Feb`, value }))

const TOGGLES0: QuickToggle[] = [
  { id: 'wifi', label: 'Wi-Fi', icon: <Glyph d={G.wifi} />, on: true, detail: 'Studio 5G' },
  { id: 'dnd', label: 'Focus', icon: <Glyph d={G.moon} />, on: false },
  { id: 'loc', label: 'Location', icon: <Glyph d={G.pin} />, on: true },
  { id: 'air', label: 'Flight mode', icon: <Glyph d={G.plane} />, on: false },
]

function QuickDemo() {
  const [toggles, setToggles] = React.useState(TOGGLES0)
  const [levels, setLevels] = React.useState<QuickLevel[]>([
    { id: 'bright', label: 'Brightness', icon: <Glyph d={G.sun} />, value: 70 },
    { id: 'vol', label: 'Volume', icon: <Glyph d={G.sound} />, value: 35 },
  ])
  return (
    <QuickToggles
      label="Quick settings"
      toggles={toggles}
      levels={levels}
      onToggle={(id, on) => setToggles((ts) => ts.map((t) => (t.id === id ? { ...t, on, detail: id === 'wifi' && !on ? undefined : t.detail } : t)))}
      onLevel={(id, value) => setLevels((ls) => ls.map((l) => (l.id === id ? { ...l, value } : l)))}
    />
  )
}

const TOOLS: WheelTool[] = [
  { id: 'git', name: 'Git hosts', icon: <Glyph d={G.branch} />, description: 'Opens a preview for every pull request.', href: '#marketing/integration-wheel' },
  { id: 'chat', name: 'Team chat', icon: <Glyph d={G.chat} />, description: 'Posts deploys and failed checks to a channel.', href: '#marketing/integration-wheel' },
  { id: 'cal', name: 'Calendars', icon: <Glyph d={G.calendar} />, description: 'Holds releases on days the team is out.', href: '#marketing/integration-wheel' },
  { id: 'issues', name: 'Issue trackers', icon: <Glyph d={G.ticket} />, description: 'Links each deploy to the issues it closes.', href: '#marketing/integration-wheel' },
  { id: 'docs', name: 'Docs', icon: <Glyph d={G.doc} />, description: 'Keeps the changelog page in step with main.', href: '#marketing/integration-wheel' },
  { id: 'analytics', name: 'Analytics', icon: <Glyph d={G.chart} />, description: 'Marks each release on your traffic charts.', href: '#marketing/integration-wheel' },
  { id: 'mail', name: 'Email', icon: <Glyph d={G.mail} />, description: 'Sends the weekly release notes to customers.', href: '#marketing/integration-wheel' },
]

const QUOTES: OrbitQuote[] = [
  { id: 'q1', name: 'Mara Lindqvist', role: 'Head of finance', company: 'Northwind Freight', outcome: 'Month end close in 2 days, not 6', quote: 'We stopped exporting to spreadsheets in the first week. The close is now a checklist we finish on Tuesday.' },
  { id: 'q2', name: 'Daniel Okafor', role: 'Controller', company: 'Lumen Health', outcome: 'One ledger for 14 clinics', quote: 'Every clinic used to send us its own file. Now the numbers are already there when we open the report.' },
  { id: 'q3', name: 'Seo-yeon Park', role: 'CFO', company: 'Brightside Studio', outcome: 'Audit prep cut from 3 weeks to 4 days', quote: 'The auditors asked for the trail behind three entries and we sent a link instead of a folder.' },
  { id: 'q4', name: 'Tomas Ruiz', role: 'Finance lead', company: 'Harbor Coffee', outcome: 'Card spend reconciled daily', quote: 'Receipts match themselves now. I look at the five that do not, not the four hundred that do.' },
  { id: 'q5', name: 'Priya Nair', role: 'VP finance', company: 'Fieldnote', outcome: 'Forecast updated every Monday', quote: 'Our board deck pulls from the same numbers as the team does, so nobody argues about which sheet is right.' },
]

const DOCK: DockItem[] = [
  { id: 'home', label: 'Home', icon: <Glyph d={G.home} />, href: '#blocks/dock-nav' },
  { id: 'boards', label: 'Boards', icon: <Glyph d={G.grid} />, href: '#blocks/dock-nav', current: true },
  { id: 'media', label: 'Media', icon: <Glyph d={G.image} />, href: '#blocks/dock-nav' },
  { id: 'files', label: 'Files', icon: <Glyph d={G.folder} />, href: '#blocks/dock-nav' },
  { id: 'search', label: 'Search', icon: <Glyph d={G.search} />, onClick: () => {} },
  { id: 'settings', label: 'Settings', icon: <Glyph d={G.gear} />, href: '#blocks/dock-nav' },
]

const WORK: PreviewItem[] = [
  { id: 'w1', title: 'Harbor Coffee', meta: 'Packaging and shop system', year: '2026', href: '#content/hover-preview-list', image: plate('Project photo, 4 by 3', 560, 400, 'b') },
  { id: 'w2', title: 'Fieldnote', meta: 'Product design, iOS and web', year: '2025', href: '#content/hover-preview-list', image: plate('Project photo, 4 by 3', 560, 400, 'c') },
  { id: 'w3', title: 'Lumen Health', meta: 'Clinic booking flow', year: '2025', href: '#content/hover-preview-list', image: plate('Project photo, 4 by 3', 560, 400, 'd') },
  { id: 'w4', title: 'Northwind Freight', meta: 'Brand identity and signage', year: '2024', href: '#content/hover-preview-list', image: plate('Project photo, 4 by 3', 560, 400, 'a') },
  { id: 'w5', title: 'Brightside Studio', meta: 'Website and type system', year: '2023', href: '#content/hover-preview-list', image: plate('Project photo, 4 by 3', 560, 400, 'e') },
]

const LOG0: LogLine[] = [
  { id: 'l1', time: '14:02:01', level: 'info', source: 'build', message: 'Installing dependencies from the lockfile' },
  { id: 'l2', time: '14:02:09', level: 'info', source: 'build', message: 'Installed 412 packages in 7.8s' },
  { id: 'l3', time: '14:02:10', level: 'debug', source: 'build', message: 'Cache key web-8f2c restored, 1.2 GB' },
  { id: 'l4', time: '14:02:14', level: 'warn', source: 'build', message: 'Image hero.png is 2.4 MB; serve a smaller size under 1 MB' },
  { id: 'l5', time: '14:02:31', level: 'info', source: 'build', message: 'Compiled 186 routes in 16.9s' },
  { id: 'l6', time: '14:02:33', level: 'error', source: 'check', message: 'Route /pricing returned 500 on the smoke test' },
  { id: 'l7', time: '14:02:34', level: 'info', source: 'check', message: 'Retrying /pricing with a fresh cache' },
]

const MORE = [
  { level: 'info', source: 'check', message: '/pricing returned 200 in 142 ms' },
  { level: 'info', source: 'deploy', message: 'Uploading 1,284 static files' },
  { level: 'debug', source: 'deploy', message: 'Region fra1 ready' },
  { level: 'info', source: 'deploy', message: 'Promoted to production' },
] as const

function LogDemo() {
  const [lines, setLines] = React.useState(LOG0)
  React.useEffect(() => {
    if (ONLY) return
    let i = 0
    const t = window.setInterval(() => {
      if (i >= MORE.length) return window.clearInterval(t)
      const m = MORE[i++]
      setLines((ls) => [...ls, { id: `m${i}`, time: `14:02:${String(35 + i * 4).padStart(2, '0')}`, ...m }])
    }, 2500)
    return () => window.clearInterval(t)
  }, [])
  return <LogStream label="Deploy 482, main" lines={lines} height={260} />
}

const STEPS: CodeStep[] = [
  { id: 's1', title: 'Install the CLI', description: 'One package, no account needed yet.', file: 'Terminal', code: 'npm install --save-dev example-deploy', result: 'Adds example-deploy to devDependencies.' },
  {
    id: 's2',
    title: 'Describe the app',
    description: 'A config file next to package.json.',
    file: 'example-deploy.config.ts',
    code: "import { defineConfig } from 'example-deploy'\n\nexport default defineConfig({\n  build: 'npm run build',\n  output: 'dist',\n  regions: ['fra1', 'iad1'],\n})",
    result: 'Builds with your own command and serves dist from two regions.',
  },
  { id: 's3', title: 'Deploy', description: 'Preview first, production when you say so.', file: 'Terminal', code: 'npx example-deploy deploy\nnpx example-deploy promote', result: 'Prints the preview URL, then promotes it.' },
]

export function PickSections() {
  return (
    <>
      <Section id="blocks/sign-in-card" title="Sign in card"><SignInDemo /></Section>
      <Section id="blocks/scrub-stat" title="Scrub stat"><ScrubStat className="max-w-md" label="Account balance, February 2026" data={BALANCE} format={(n) => `$${n.toLocaleString('en-US')}`} /></Section>
      <Section id="blocks/quick-toggles" title="Quick toggles"><QuickDemo /></Section>
      <Section id="commerce/scratch-reveal" title="Scratch reveal">
        <ScratchReveal title="Your thank you code" detail="$25 off your next order over $80" code="THANKS-7QX4" note="Valid until 30 April 2026" />
      </Section>
      <Section id="marketing/integration-wheel" title="Integration wheel">
        <IntegrationWheel
          className="sm:grid-cols-2 sm:gap-8"
          title="Works with the tools you have"
          lead="Connect the services your team already uses. Each one takes a minute and a single sign in."
          center={<Glyph d={G.grid} />}
          tools={TOOLS}
          more={{ label: 'All integrations', href: '#marketing/integration-wheel' }}
        />
      </Section>
      <Section id="marketing/quote-orbit" title="Quote orbit"><QuoteOrbit title="Finance teams that closed faster" quotes={QUOTES} /></Section>
      <Section id="blocks/dock-nav" title="Dock nav"><div className="pt-12"><DockNav items={DOCK} /></div></Section>
      <Section id="content/hover-preview-list" title="Hover preview list"><HoverPreviewList items={WORK} /></Section>
      <Section id="blocks/log-stream" title="Log stream"><LogDemo /></Section>
      <Section id="marketing/code-steps" title="Code steps">
        <CodeSteps title="Ship in three steps" lead="From an empty folder to a production URL in about five minutes." steps={STEPS} cta={{ label: 'Read the docs', href: '#marketing/code-steps' }} />
      </Section>
    </>
  )
}

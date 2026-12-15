import * as React from 'react'
import {
  AvailabilityCard, type AvailabilityDay,
  FrameGrid, type FrameItem,
  MegaMenu, type MegaItem,
  MetricFeature,
  ShareBreakdown,
  SqueezeGallery, type SqueezeItem,
  StarToggle,
  StoryViewer, type StorySlide,
  TabbedShowcase, type ShowcaseTab,
} from '../../src'
import { plate } from './placeholder'
import { ONLY } from './stage'

// Demo sections for the third batch written after the owner's 21st.dev bookmarks. Same wrapper as sections.tsx:
// one data-registry-id per entry. Names, numbers and places are sample data.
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

const STORY: StorySlide[] = [
  { id: 's1', image: plate('Story photo, 9 by 16', 360, 640, 'b'), alt: 'The new shop front at opening time', caption: 'Doors open at eight on Saturday.' },
  { id: 's2', image: plate('Story photo, 9 by 16', 360, 640, 'c'), alt: 'Two baristas behind the counter', caption: 'Mina and Joon run the first shift.' },
  { id: 's3', image: plate('Story photo, 9 by 16', 360, 640, 'd'), alt: 'A tray of fresh pastries', caption: 'Baked on site from six.' },
  { id: 's4', image: plate('Story photo, 9 by 16', 360, 640, 'a'), alt: 'The menu board', caption: 'The full menu is on our site.' },
]

const SQUEEZE: SqueezeItem[] = [
  { id: 'q1', title: 'Plan', description: 'Lay out the quarter on one board and see who is free before you assign.', image: plate('Product photo, 16 by 9', 960, 540, 'c'), link: { label: 'See planning', href: '#media/squeeze-gallery' } },
  { id: 'q2', title: 'Track', description: 'Every task keeps its history, so a status meeting becomes a link.', image: plate('Product photo, 16 by 9', 960, 540, 'b'), link: { label: 'See tracking', href: '#media/squeeze-gallery' } },
  { id: 'q3', title: 'Review', description: 'Comments sit on the work itself, not in a thread somewhere else.', image: plate('Product photo, 16 by 9', 960, 540, 'd'), link: { label: 'See reviews', href: '#media/squeeze-gallery' } },
  { id: 'q4', title: 'Report', description: 'A weekly summary writes itself from what the team closed.', image: plate('Product photo, 16 by 9', 960, 540, 'a'), link: { label: 'See reports', href: '#media/squeeze-gallery' } },
  { id: 'q5', title: 'Archive', description: 'Finished projects stay searchable with every file they used.', image: plate('Product photo, 16 by 9', 960, 540, 'e'), link: { label: 'See the archive', href: '#media/squeeze-gallery' } },
]

const FRAMES: FrameItem[] = [
  ['Harbor walk', 'Busan, 2025', 'b'],
  ['Morning market', 'Jeonju, 2025', 'c'],
  ['Station roof', 'Seoul, 2024', 'd'],
  ['Tea fields', 'Boseong, 2024', 'a'],
  ['Old town lanes', 'Gyeongju, 2024', 'e'],
  ['Ferry deck', 'Mokpo, 2023', 'c'],
  ['River path', 'Chuncheon, 2023', 'b'],
  ['Night stalls', 'Daegu, 2023', 'd'],
  ['Pine coast', 'Gangneung, 2022', 'a'],
].map(([title, meta, tone], i) => ({ id: `f${i}`, title, meta, href: '#media/frame-grid', image: plate('Photo, 4 by 3', 640, 480, tone as 'a') }))

const DAYS: AvailabilityDay[] = [
  ['Mo 3', 'Monday 3 March', 8, 8], ['Tu 4', 'Tuesday 4 March', 6, 8], ['We 5', 'Wednesday 5 March', 8, 8], ['Th 6', 'Thursday 6 March', 4, 8], ['Fr 7', 'Friday 7 March', 2, 6],
  ['Mo 10', 'Monday 10 March', 8, 8], ['Tu 11', 'Tuesday 11 March', 3, 8], ['We 12', 'Wednesday 12 March', 0, 0], ['Th 13', 'Thursday 13 March', 0, 8], ['Fr 14', 'Friday 14 March', 0, 6],
].map(([label, name, booked, capacity], i) => ({ id: `d${i}`, label: label as string, name: name as string, booked: booked as number, capacity: capacity as number }))

const TABS: ShowcaseTab[] = [
  { id: 'inbox', label: 'Inbox', description: 'Every request from chat, email and forms in one queue.', image: plate('Product screen: inbox, 16 by 10', 1280, 800, 'c', 'screen'), alt: 'The inbox with twelve open requests sorted by due date' },
  { id: 'board', label: 'Board', description: 'Drag work between stages; the owner sees it move.', image: plate('Product screen: board, 16 by 10', 1280, 800, 'e', 'screen'), alt: 'A board with four stages and cards in each' },
  { id: 'docs', label: 'Docs', description: 'Specs live next to the tasks they describe.', image: plate('Product screen: docs, 16 by 10', 1280, 800, 'a', 'screen'), alt: 'A spec document with linked tasks in the margin' },
  { id: 'reports', label: 'Reports', description: 'Cycle time and load per person, updated hourly.', image: plate('Product screen: reports, 16 by 10', 1280, 800, 'b', 'screen'), alt: 'A report of cycle time per week for the last quarter' },
]

const MENU: MegaItem[] = [
  {
    id: 'product',
    label: 'Product',
    groups: [
      { title: 'Build', links: [{ label: 'Projects', href: '#marketing/mega-menu', description: 'Plan work in boards, lists or a timeline.' }, { label: 'Docs', href: '#marketing/mega-menu', description: 'Specs and notes next to the work.' }] },
      { title: 'Run', links: [{ label: 'Automations', href: '#marketing/mega-menu', description: 'Move tasks when a rule says so.' }, { label: 'Reports', href: '#marketing/mega-menu', description: 'Cycle time and load per person.' }] },
      { title: 'Connect', links: [{ label: 'Integrations', href: '#marketing/mega-menu', description: 'Git hosts, chat and calendars.' }, { label: 'API', href: '#marketing/mega-menu', description: 'Read and write everything you see.' }] },
    ],
    feature: { label: 'What shipped in March', href: '#marketing/mega-menu', description: 'Recurring tasks, a faster board and twelve fixes.' },
  },
  {
    id: 'teams',
    label: 'Teams',
    groups: [
      { title: 'By team', links: [{ label: 'Engineering', href: '#marketing/mega-menu' }, { label: 'Design', href: '#marketing/mega-menu' }, { label: 'Operations', href: '#marketing/mega-menu' }] },
      { title: 'By size', links: [{ label: 'Startups', href: '#marketing/mega-menu' }, { label: 'Enterprise', href: '#marketing/mega-menu' }] },
    ],
  },
  { id: 'pricing', label: 'Pricing', href: '#marketing/mega-menu' },
  { id: 'docs', label: 'Docs', href: '#marketing/mega-menu' },
]

export function BookmarkSections() {
  return (
    <>
      <Section id="media/story-viewer" title="Story viewer">
        <div className="mx-auto w-52">
          <StoryViewer author="Harbor Coffee" time="2 h ago" slides={STORY} duration={4000} />
        </div>
      </Section>
      <Section id="media/squeeze-gallery" title="Squeeze gallery"><SqueezeGallery items={SQUEEZE} className="sm:h-[24rem]" /></Section>
      <Section id="media/frame-grid" title="Frame grid"><FrameGrid items={FRAMES} /></Section>
      <Section id="blocks/star-toggle" title="Star toggle">
        <div className="flex flex-wrap items-center gap-3">
          <StarToggle count={1284} defaultPressed pressedLabel="Starred" />
          <StarToggle count={36} />
          <StarToggle iconOnly label="Save to favourites" />
        </div>
      </Section>
      <Section id="blocks/share-breakdown" title="Share breakdown">
        <ShareBreakdown
          className="max-w-md"
          title="Cloud spend, March"
          total="$48,210"
          source="Billing export, 31 March 23:59 UTC"
          shares={[
            { id: 'compute', name: 'Compute', value: 21400, display: '$21.4k' },
            { id: 'storage', name: 'Storage', value: 11050, display: '$11.1k' },
            { id: 'network', name: 'Network', value: 8320, display: '$8.3k' },
            { id: 'db', name: 'Databases', value: 5120, display: '$5.1k' },
            { id: 'other', name: 'Other', value: 2320, display: '$2.3k' },
          ]}
          rowsTitle="Largest projects"
          rows={[
            { id: 'web', name: 'Storefront', detail: 'prod-web', value: '$14,920', change: 6.2 },
            { id: 'data', name: 'Data pipeline', detail: 'prod-data', value: '$9,480', change: -3.4 },
            { id: 'ml', name: 'Search ranking', detail: 'prod-ml', value: '$7,130', change: 0 },
          ]}
          period="the month before"
        />
      </Section>
      <Section id="blocks/availability-card" title="Availability card">
        <AvailabilityCard
          className="max-w-md"
          name="Hana Seo"
          role="Product designer, freelance"
          days={DAYS}
          period="over the next two weeks"
          next="Next full day free: Thursday 13 March"
          action={{ label: 'Ask about a project', href: '#blocks/availability-card' }}
        />
      </Section>
      <Section id="marketing/tabbed-showcase" title="Tabbed showcase">
        <TabbedShowcase title="One place for the whole team" lead="Requests, plans and reports share one workspace." tabs={TABS} link={{ label: 'Take the tour', href: '#marketing/tabbed-showcase' }} />
      </Section>
      <Section id="marketing/metric-feature" title="Metric feature">
        <MetricFeature
          metric="4.2 days"
          claim="From a signed order to a delivered kitchen, down from eleven."
          source="Median over 1,180 installs, January to June 2026, from our delivery records."
          sourceLink={{ label: 'How we measured it', href: '#marketing/metric-feature' }}
          image={plate('Photo of an installed kitchen, 4 by 5', 640, 800, 'd')}
          alt="A fitted kitchen on the day of delivery"
          figures={[
            { id: 'a', value: '96%', label: 'delivered on the promised day', source: 'Delivery records, same period' },
            { id: 'b', value: '1 visit', label: 'to measure, instead of three', source: 'Fitter schedules' },
            { id: 'c', value: '38', label: 'fitters in four cities', source: 'Staff list, July 2026' },
          ]}
        />
      </Section>
      <Section id="marketing/mega-menu" title="Mega menu">
        <div className="min-h-[26rem]">
          <div className="flex items-start gap-6 border-b border-border-soft pb-2">
            <a href="#marketing/mega-menu" className="inline-flex h-11 shrink-0 items-center text-title font-semibold text-text">Plotline</a>
            <MegaMenu className="flex-1" items={MENU} defaultOpen={ONLY ? 'product' : undefined} />
          </div>
        </div>
      </Section>
    </>
  )
}

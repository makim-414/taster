'use client';

// The home page around the diagnosis: a hero with the address field and the film, the rules it measures, how an agent
// goes from a finding to a fix (with the registry's components running live), Metricly before and with Taster, a
// closer look at the components, and a wall of pages made with Taster. Every string is in English and Korean (lang.tsx).
// Live components run in the stage frame the gallery uses (/stage/index.html), so they are the registry's own code.
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CompareReveal } from './compare-reveal.tsx';
import { stageSrc } from './components/studio.tsx';
import { CopyLine, Diagnose } from './diagnose.tsx';
import { LangProvider, LangToggle, useLang, useT } from './lang.tsx';

type Finding = { id: string; name: string; wide: number; narrow: number };
type Swap = { rule: string; ruleName: string; pattern: string; patternName: string; component: string };
type ShowcaseItem = { id: string; name: string; group: string; slug: string };
export type HomeData = {
  ruleCount: number;
  measured: { id: string; name: string }[];
  before: Finding[];
  swaps: Swap[];
  showcase: ShowcaseItem[];
  componentCount: number;
};

const GITHUB = 'https://github.com/makim-414/taster';

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Whether the element is within margin of the viewport, and whether it is on screen. */
function useNear<T extends Element>(margin = '300px') {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const a = new IntersectionObserver((e) => { if (e[e.length - 1].isIntersecting) setNear(true); }, { rootMargin: margin });
    const b = new IntersectionObserver((e) => setVisible(e[e.length - 1].isIntersecting));
    a.observe(el);
    b.observe(el);
    return () => { a.disconnect(); b.disconnect(); };
  }, [margin]);
  return { ref, near, visible };
}

/** Width of the element, for scaling a fixed-size frame into it. */
function useWidth<T extends Element>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

/**
 * A registry component running live in the stage frame, drawn at a fixed size and scaled to the box. Loaded once it is
 * near the screen and paused while it is off screen. The frame is for pointers only (keyboard and screen readers get the
 * link to the component's page next to it), as on the gallery's cards.
 */
function LiveComponent({ id, theme, title, w = 720, h = 450 }: { id: string; theme: 'light' | 'dark'; title: string; w?: number; h?: number }) {
  const { ref: nearRef, near, visible } = useNear<HTMLDivElement>();
  const { ref: sizeRef, width } = useWidth<HTMLDivElement>();
  const frame = useRef<HTMLIFrameElement>(null);
  const [src] = useState(() => stageSrc(id, { theme, tokens: {} }));
  const hold = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: 'taster-pause', paused: !visible }, location.origin);
  }, [visible]);
  useEffect(hold, [hold]);
  const setRefs = (el: HTMLDivElement | null) => {
    (nearRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
    (sizeRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
  };
  return (
    <div ref={setRefs} className="live" style={{ aspectRatio: `${w} / ${h}` }}>
      {near && width ? (
        <iframe
          ref={frame}
          src={src}
          title={title}
          tabIndex={-1}
          aria-hidden="true"
          onLoad={hold}
          style={{ width: w, height: h, transform: `scale(${width / w})` }}
        />
      ) : null}
    </div>
  );
}

/** A page of this site (one of the examples) in a scaled frame, for pointers only. */
function LivePage({ src, title, w, h }: { src: string; title: string; w: number; h: number }) {
  const { ref: nearRef, near } = useNear<HTMLDivElement>();
  const { ref: sizeRef, width } = useWidth<HTMLDivElement>();
  const setRefs = (el: HTMLDivElement | null) => {
    (nearRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
    (sizeRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
  };
  return (
    <div ref={setRefs} className="live" style={{ aspectRatio: `${w} / ${h}` }}>
      {near && width ? (
        <iframe src={src} title={title} tabIndex={-1} aria-hidden="true" style={{ width: w, height: h, transform: `scale(${width / w})` }} />
      ) : null}
    </div>
  );
}

function Masthead() {
  const t = useT();
  return (
    <header className="masthead home-masthead">
      <p className="wordmark">
        <Link href="/" aria-label={t({ en: 'Taster home', ko: 'Taster 홈' })}>Taster</Link>
      </p>
      <nav className="home-nav" aria-label={t({ en: 'Site', ko: '사이트' })}>
        <Link href="/components">{t({ en: 'Components', ko: '부품' })}</Link>
        <Link href="/demo">{t({ en: 'Demo', ko: '데모' })}</Link>
        <Link href="/tone">{t({ en: 'Tone', ko: '톤 고르기' })}</Link>
        <Link href="/bookmarklet">{t({ en: 'Bookmarklet', ko: '북마클릿' })}</Link>
        <a href={GITHUB}>GitHub</a>
      </nav>
      <LangToggle />
    </header>
  );
}

function Film() {
  const t = useT();
  const reduced = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  // Plays on its own only without a reduced motion preference; the poster is the film's last frame either way.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (reduced) {
      v.pause();
      return;
    }
    v.play().catch(() => setPlaying(false));
  }, [reduced]);
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => setPlaying(false));
    else v.pause();
  };
  return (
    <figure className="film">
      <video
        ref={video}
        src="/media/promo.mp4"
        poster="/media/promo-poster.jpg"
        muted
        loop
        playsInline
        preload="metadata"
        width={1280}
        height={720}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        aria-label={t({
          en: 'Taster film, no sound: one-line prompts make landing pages, the Metricly draft is called slop, and the rebuild that follows has no slop.',
          ko: 'Taster 소개 영상, 소리 없음: 한 줄 프롬프트로 만든 랜딩 페이지들, 슬롭이라 불린 Metricly 첫 판, 그리고 슬롭 없이 다시 지은 판.',
        })}
      />
      <figcaption>
        <span>{t({ en: 'Twelve seconds from the Taster film.', ko: 'Taster 소개 영상의 12초.' })}</span>
        <button type="button" className="text-button" onClick={toggle} aria-pressed={!playing}>
          {playing ? t({ en: 'Pause', ko: '멈추기' }) : t({ en: 'Play', ko: '재생' })}
        </button>
      </figcaption>
    </figure>
  );
}

function RuleStrip({ rules }: { rules: HomeData['measured'] }) {
  const t = useT();
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const run = !reduced && !paused;
  const list = (hidden: boolean) => (
    <ul className="strip-list" aria-hidden={hidden || undefined}>
      {rules.map((r) => (
        <li key={r.id}>
          <code>{r.id}</code> <span lang="en">{r.name}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="strip" aria-labelledby="strip-title">
      <div className="strip-head">
        <h2 id="strip-title">{t({ en: `What it measures: ${rules.length} rules, in a real browser`, ko: `재는 것: 규칙 ${rules.length}개, 실제 브라우저로` })}</h2>
        {reduced ? null : (
          <button type="button" className="text-button" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
            {paused ? t({ en: 'Play', ko: '재생' }) : t({ en: 'Pause', ko: '멈추기' })}
          </button>
        )}
      </div>
      <div className="strip-view">
        <div className={run ? 'strip-track strip-run' : 'strip-track'}>
          {list(false)}
          {list(true)}
        </div>
      </div>
    </section>
  );
}

const STEP_MS = 9000;

function HowItWorks({ data }: { data: HomeData }) {
  const t = useT();
  const reduced = useReducedMotion();
  const { ref, visible } = useNear<HTMLElement>('0px');
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState(false);
  const auto = !reduced && !held && visible;
  const steps = [
    {
      name: t({ en: 'Diagnose', ko: '진단' }),
      text: t({
        en: `The agent opens the page at 1440 and 390 wide and measures it with the same detector this site runs. Metricly's first draft hit ${data.before.length} rules.`,
        ko: `에이전트가 페이지를 1440 폭과 390 폭으로 열고, 이 사이트가 쓰는 것과 같은 검사기로 잽니다. Metricly 의 첫 판은 규칙 ${data.before.length}개에 걸렸습니다.`,
      }),
    },
    {
      name: t({ en: 'Swap', ko: '교체' }),
      text: t({
        en: 'Each rule names the patterns that replace it, and each pattern names the components that build it. The agent picks one and fetches its source.',
        ko: '규칙마다 그 자리를 대신할 패턴이 있고, 패턴마다 그것을 짓는 부품이 있습니다. 에이전트는 하나를 골라 소스를 가져옵니다.',
      }),
    },
    {
      name: t({ en: 'Rebuild', ko: '재구성' }),
      text: t({
        en: 'The page is rebuilt with the same words and numbers, then measured again until nothing is hit at either width.',
        ko: '같은 말과 숫자로 페이지를 다시 짓고, 두 폭 모두 걸리는 것이 없을 때까지 다시 잽니다.',
      }),
    },
  ];
  const pick = (i: number) => {
    setHeld(true);
    setStep(i);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const next = e.key === 'ArrowRight' ? step + 1 : e.key === 'ArrowLeft' ? step - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? 2 : null;
    if (next === null) return;
    e.preventDefault();
    const i = (next + 3) % 3;
    pick(i);
    document.getElementById(`how-tab-${i}`)?.focus();
  };
  return (
    <section ref={ref} className="how" aria-labelledby="how-title">
      <div className="section-head">
        <h2 id="how-title">{t({ en: 'From a finding to a fix', ko: '찾은 것에서 고친 것까지' })}</h2>
        <p>
          {t({
            en: 'Your coding agent calls Taster as tools. Each step below is the real output for Metricly, and the components are the registry’s own, running live.',
            ko: '코딩 에이전트는 Taster 를 도구로 부릅니다. 아래 단계는 Metricly 에서 실제로 나온 결과이고, 부품은 레지스트리의 것을 그대로 돌립니다.',
          })}
        </p>
      </div>
      <div className="how-tabs" role="tablist" aria-label={t({ en: 'Steps', ko: '단계' })} onKeyDown={onKey}>
        {steps.map((s, i) => (
          <button
            key={i}
            id={`how-tab-${i}`}
            type="button"
            role="tab"
            className="how-tab"
            aria-selected={step === i}
            aria-controls={`how-panel-${i}`}
            tabIndex={step === i ? 0 : -1}
            onClick={() => pick(i)}
          >
            <span className="how-tab-name">{s.name}</span>
            <span className="how-tab-text">{s.text}</span>
            {step === i && auto ? (
              <span className="how-progress" aria-hidden="true" key={step} onAnimationEnd={() => setStep((step + 1) % 3)} style={{ animationDuration: `${STEP_MS}ms` }} />
            ) : null}
          </button>
        ))}
      </div>
      <div className="how-screen theme-dark">
        <div id="how-panel-0" role="tabpanel" aria-labelledby="how-tab-0" hidden={step !== 0} className="how-panel">
          <div className="agent-log">
            <p className="call">
              <code>diagnose</code> <span>before.html, 1440 + 390</span>
            </p>
            <p className="answer">{t({ en: `${data.before.length} rules hit, 85 measured`, ko: `잰 규칙 85개 중 ${data.before.length}개에 걸림` })}</p>
            <ul className="finding-list">
              {data.before.map((f) => (
                <li key={f.id}>
                  <code>{f.id}</code> <span lang="en">{f.name}</span>
                </li>
              ))}
            </ul>
          </div>
          <figure className="how-shot">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/compare/metricly/before-780.jpg"
              width={780}
              height={523}
              loading="lazy"
              alt={t({
                en: 'Metricly draft at 1300 wide, every finding outlined in red: the purple glow behind the hero, the pill above the headline, the accent words in the headline and the dashboard drawn as cards inside cards.',
                ko: '1300 폭으로 연 Metricly 첫 판. 히어로 뒤 보라 빛 번짐, 제목 위 알약, 제목 속 강조 단어, 카드 속 카드로 그린 대시보드마다 빨간 테두리.',
              })}
            />
          </figure>
        </div>
        <div id="how-panel-1" role="tabpanel" aria-labelledby="how-tab-1" hidden={step !== 1} className="how-panel">
          <div className="agent-log">
            <p className="call">
              <code>suggest_swaps</code> <span>{t({ en: `${data.swaps.length} of the findings`, ko: `걸린 것 중 ${data.swaps.length}개` })}</span>
            </p>
            <ol className="swap-list">
              {data.swaps.map((s) => (
                <li key={s.rule}>
                  <span className="swap-from">
                    <code>{s.rule}</code> <span lang="en">{s.ruleName}</span>
                  </span>
                  <span className="swap-to">
                    <span lang="en">{s.patternName}</span>, <Link href={`/components/${s.component}`}><code>{s.component}</code></Link>
                  </span>
                </li>
              ))}
            </ol>
            <p className="call">
              <code>get_component</code> <span>blocks/kpi, blocks/accordion</span>
            </p>
          </div>
          <div className="how-parts">
            <LiveComponent id="blocks/kpi" theme="dark" title="KPI" h={240} />
            <LiveComponent id="blocks/accordion" theme="dark" title="Accordion" h={300} />
          </div>
        </div>
        <div id="how-panel-2" role="tabpanel" aria-labelledby="how-tab-2" hidden={step !== 2} className="how-panel how-panel-wide">
          <div className="agent-log">
            <p className="call">
              <code>diagnose</code> <span>after.html, 1440 + 390</span>
            </p>
            <p className="answer">{t({ en: '0 rules hit at 1440, 0 at 390', ko: '1440 폭 0건, 390 폭 0건' })}</p>
            <p className="note">
              <a href="/examples/metricly/after.html">{t({ en: 'Open the rebuilt page', ko: '다시 지은 페이지 열기' })}</a>
            </p>
          </div>
          {step === 2 ? <LivePage src="/examples/metricly/after.html" title={t({ en: 'Metricly, rebuilt', ko: '다시 지은 Metricly' })} w={1440} h={900} /> : null}
        </div>
      </div>
      <p className="how-foot">
        {!reduced ? (
          <button type="button" className="text-button" onClick={() => setHeld((h) => !h)} aria-pressed={held}>
            {held ? t({ en: 'Play the steps', ko: '단계 넘기기' }) : t({ en: 'Hold this step', ko: '이 단계에 멈추기' })}
          </button>
        ) : null}
      </p>
    </section>
  );
}

function BeforeWith({ data }: { data: HomeData }) {
  const t = useT();
  return (
    <section className="before-with" aria-labelledby="bw-title">
      <div className="section-head">
        <h2 id="bw-title">{t({ en: 'Before, and with Taster', ko: '고치기 전, 그리고 Taster 로' })}</h2>
        <p>{t({ en: 'Metricly is a made-up product. Drag the line in the middle to compare.', ko: 'Metricly 는 지어낸 제품입니다. 가운데 선을 좌우로 끌어 비교해 보세요.' })}</p>
      </div>
      <div className="bw-split">
        <div className="bw-side bw-before theme-dark">
          <p className="bw-label">{t({ en: 'Before', ko: '고치기 전' })}</p>
          <p className="bw-count">{data.before.length}</p>
          <p>
            {t({
              en: `Made by a clean Claude Code session from a one-line prompt. Taster found ${data.before.length} rules.`,
              ko: `깨끗한 Claude Code 세션이 한 줄 프롬프트로 만든 판입니다. Taster 가 규칙 ${data.before.length}개를 찾았습니다.`,
            })}
          </p>
          <p className="bw-prompt" lang="en">Build me a landing page for Metricly, a product analytics dashboard for startups. One index.html file.</p>
        </div>
        <div className="bw-side bw-with">
          <p className="bw-label">{t({ en: 'With Taster', ko: 'Taster 로' })}</p>
          <p className="bw-count">0</p>
          <p>
            {t({
              en: 'The same words and numbers, rebuilt. 0 rules at 1440 and at 390.',
              ko: '같은 말과 숫자로 다시 지었습니다. 1440 폭과 390 폭 모두 0건입니다.',
            })}
          </p>
        </div>
      </div>
      <CompareReveal
        label={t({ en: 'Metricly before and after, compared', ko: 'Metricly 고치기 전과 다시 지은 판 비교' })}
        before={{
          src: '/compare/metricly/before.jpg',
          alt: t({
            en: 'Metricly draft: a centered hero on a pale purple glow, a pill reading New above the headline, two headline words in indigo, two buttons, and a dashboard drawn as cards inside a card. Every finding is outlined in red.',
            ko: 'Metricly 첫 판: 연보라 빛 번짐 위 가운데 정렬 히어로, 제목 위 New 알약, 남색으로 칠한 제목 두 단어, 버튼 두 개, 카드 안에 카드로 그린 대시보드. 걸린 곳마다 빨간 테두리.',
          }),
        }}
        after={{
          src: '/compare/metricly/after.jpg',
          alt: t({
            en: 'Metricly rebuilt: a dark stage with a serif headline on the left, a short paragraph and one button on the right, and below them the real dashboard running off the right edge, with a weekly note lifted off it.',
            ko: '다시 지은 Metricly: 어두운 무대 왼쪽에 세리프 제목, 오른쪽에 짧은 글과 버튼 하나, 그 아래 오른쪽 끝으로 잘려 나가는 실제 대시보드와 그 위에 떠 있는 주간 메모.',
          }),
        }}
      />
      <div className="sample-captions">
        <p>
          <a href="/examples/metricly/before.html">before.html</a>
        </p>
        <p>
          <a href="/examples/metricly/after.html">after.html</a>
        </p>
      </div>
      <p className="sample-more">
        {t({ en: 'To watch agents diagnose, rebuild layer by layer and move the tokens, see the ', ko: '에이전트 여럿이 진단하고, 레이어마다 다시 쌓고, 토큰을 움직이는 과정은 Acme Ledger 예시로 ' })}
        <a href="/demo">{t({ en: 'moving demo', ko: '움직이는 데모' })}</a>
        {t({ en: ', played on the Acme Ledger example.', ko: '에서 볼 수 있습니다.' })}
      </p>
    </section>
  );
}

const BLURB: Record<string, { en: string; ko: string }> = {
  'blocks/coverflow-carousel': { en: 'A row of covers that bends toward you at the edges. Drag it, or use the arrows.', ko: '가장자리로 갈수록 휘어 다가오는 표지 한 줄. 끌거나 화살표로 넘깁니다.' },
  'marketing/step-showcase': { en: 'Steps you click through, each with its own screen.', ko: '단계를 눌러 넘기면 단계마다 화면이 바뀝니다.' },
  'motion/thinking-orb': { en: 'Small point orbs that say an agent is working.', ko: '에이전트가 일하는 중임을 알리는 작은 점 구체.' },
  'chat/approval-step': { en: 'The agent stops and asks before it acts.', ko: '에이전트가 실행 전에 멈추고 묻는 단계.' },
  'blocks/glass-folder': { en: 'A folder with depth, for a set of files.', ko: '파일 묶음을 담는 입체 폴더.' },
  'marketing/index-testimonial': { en: 'One quote at a time, set like an index.', ko: '후기를 한 개씩, 색인처럼 넘깁니다.' },
  'motion/wireframe-form': { en: 'Line drawings that turn slowly in place.', ko: '제자리에서 천천히 도는 선 그림.' },
};

function Showcase({ data }: { data: HomeData }) {
  const t = useT();
  const [first, ...rest] = data.showcase;
  const blurb = (id: string) => (BLURB[id] ? t(BLURB[id]) : '');
  return (
    <section className="showcase" aria-labelledby="sc-title">
      <div className="section-head">
        <h2 id="sc-title">{t({ en: 'Components, up close', ko: '부품, 가까이서' })}</h2>
        <p>
          {t({
            en: `${data.componentCount} components, many redrawn after 21st.dev listings with their credit kept. These run live from the registry; open one to try it in your brand.`,
            ko: `부품 ${data.componentCount}개. 상당수는 21st.dev 에 올라온 것을 다시 그리고 출처를 남겼습니다. 아래는 레지스트리에서 그대로 돌아가는 화면이고, 열면 내 브랜드로 입혀 볼 수 있습니다.`,
          })}
        </p>
      </div>
      <div className="sc-feature">
        <div className="sc-stage">
          <LiveComponent id={first.id} theme="light" title={first.name} w={900} h={560} />
        </div>
        <div className="sc-feature-copy">
          <h3>
            <Link href={`/components/${first.group}/${first.slug}`}>{first.name}</Link>
          </h3>
          <p>{blurb(first.id)}</p>
          <p>
            <Link href="/components" className="sc-all">
              {t({ en: `All ${data.componentCount} components`, ko: `부품 ${data.componentCount}개 모두 보기` })}
            </Link>
          </p>
        </div>
      </div>
      <ul className="sc-rail">
        {rest.map((c, i) => (
          <li key={c.id} className={`sc-item sc-depth-${i % 3}`}>
            <LiveComponent id={c.id} theme={i % 2 ? 'dark' : 'light'} title={c.name} />
            <h3>
              <Link href={`/components/${c.group}/${c.slug}`}>{c.name}</Link>
            </h3>
            <p>{blurb(c.id)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const WALL = [
  { file: 'metricly', href: '/examples/metricly/after.html', name: { en: 'Metricly, home', ko: 'Metricly, 첫 화면' }, w: 864, h: 540 },
  { file: 'metricly-phone', href: '/examples/metricly/after.html', name: { en: 'Metricly at 390', ko: 'Metricly, 390 폭' }, w: 468, h: 1013 },
  { file: 'acme-ledger', href: '/examples/rebuild/after.html', name: { en: 'Acme Ledger, dark', ko: 'Acme Ledger, 어두운 판' }, w: 864, h: 540 },
  { file: 'metricly-pricing', href: '/examples/metricly/after.html#pricing', name: { en: 'Metricly, pricing', ko: 'Metricly, 요금' }, w: 864, h: 540 },
  { file: 'icon-slots', href: null, name: { en: 'Icon slots, five variations each', ko: '아이콘 자리, 자리마다 다섯 가지' }, w: 864, h: 540 },
];

function MadeWith() {
  const t = useT();
  return (
    <section className="made-with theme-dark" aria-labelledby="mw-title">
      <div className="section-head">
        <h2 id="mw-title">{t({ en: 'Made with Taster', ko: 'Taster 로 만든 화면' })}</h2>
        <p>
          {t({
            en: 'Made-up products from this repository, built or rebuilt to the rules. Each screen was diagnosed before it went on this wall: 0 rules hit.',
            ko: '이 저장소에 있는 가상의 제품들을 규칙대로 짓거나 다시 지었습니다. 화면마다 벽에 올리기 전에 진단해 0건을 확인했습니다.',
          })}
        </p>
      </div>
      <div className="wall">
        <ul className="wall-tilt">
          {WALL.map((w) => {
            const picture = (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/made-with/${w.file}.jpg`} width={w.w} height={w.h} loading="lazy" alt="" />
            );
            return (
              <li key={w.file} className={w.file === 'metricly-phone' ? 'wall-tile wall-phone' : 'wall-tile'}>
                {w.href ? (
                  <a href={w.href} className="wall-link">
                    {picture}
                    <span className="wall-name">{t(w.name)}</span>
                  </a>
                ) : (
                  <div className="wall-link">
                    {picture}
                    <span className="wall-name">{t(w.name)}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Closing() {
  const t = useT();
  return (
    <>
      <section className="install" aria-labelledby="install-title">
        <h2 id="install-title">{t({ en: 'Fix it with Taster', ko: 'Taster 로 고치기' })}</h2>
        <p>
          {t({
            en: 'Add Taster to your coding agent and say “fix the slop on this site”. It swaps each rule it hits for the pattern written for it, and builds new screens to the same rules.',
            ko: '코딩 에이전트에 Taster 를 넣고 “이 사이트 슬롭 고쳐줘”라고 하면, 걸린 규칙마다 적힌 패턴으로 바꿉니다. 새로 지을 때도 같은 규칙으로 짓습니다.',
          })}
        </p>
        <CopyLine />
      </section>
      <footer className="colophon">
        <p>
          {t({
            en: 'The detector is one file in the repository, data/rules/detect.js, and this page is measured with it too. To measure the page you are on, use the ',
            ko: '검사기는 저장소의 data/rules/detect.js 하나이고, 이 화면도 같은 검사기로 잽니다. 보고 있는 페이지에서 바로 재려면 ',
          })}
          <a href="/bookmarklet">{t({ en: 'bookmarklet and extension', ko: '북마클릿과 확장' })}</a>
          {t({ en: '. The parts for fixing are in the ', ko: '을 쓰세요. 고칠 때 쓰는 부품은 ' })}
          <a href="/components">{t({ en: 'component gallery', ko: '부품 갤러리' })}</a>
          {t({ en: '. MIT licensed, source on ', ko: '에 있습니다. MIT 라이선스, 소스는 ' })}
          <a href={GITHUB}>{t({ en: 'GitHub', ko: 'GitHub 저장소' })}</a>
          {t({ en: '.', ko: '에 있습니다.' })}
        </p>
        <p>
          {t({
            en: 'This site has no analytics scripts and no cookies. Settings you pick in the gallery and your language stay in this browser (',
            ko: '이 사이트에는 분석 스크립트와 쿠키가 없습니다. 갤러리에서 고른 설정과 언어는 이 브라우저 안(',
          })}
          <code>localStorage</code>
          {t({
            en: '), and the IP addresses used for rate limits stay in server memory until the server restarts. Vercel, which hosts the site, keeps request logs under its own policy.',
            ko: ')에만 남고, 속도 제한에 쓰는 IP 주소는 서버 메모리에만 있다가 서버가 다시 뜨면 사라집니다. 호스팅을 맡은 Vercel 이 남기는 요청 기록은 Vercel 의 정책을 따릅니다.',
          })}
        </p>
      </footer>
    </>
  );
}

function HomeBody({ data }: { data: HomeData }) {
  const { lang } = useLang();
  return (
    <main className="page home" lang={lang}>
      <Masthead />
      <Diagnose ruleCount={data.ruleCount} aside={<Film />} />
      <RuleStrip rules={data.measured} />
      <HowItWorks data={data} />
      <BeforeWith data={data} />
      <Showcase data={data} />
      <MadeWith />
      <Closing />
    </main>
  );
}

export function Home({ data }: { data: HomeData }): ReactNode {
  return (
    <LangProvider>
      <HomeBody data={data} />
    </LangProvider>
  );
}

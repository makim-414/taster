'use client';

import { useEffect, useRef, useState } from 'react';
import type { RuleHit, Summary } from '../lib/diagnose.ts';
import { errorText, notDiagnosedText } from '../lib/messages.ts';
import { useLang, useT } from './lang.tsx';

const INSTALL = 'npx skills add https://github.com/makim-414/taster --skill taster';
const SEVERITY: Record<RuleHit['severity'], { en: string; ko: string }> = {
  high: { en: 'high', ko: '높음' },
  medium: { en: 'medium', ko: '중간' },
  low: { en: 'low', ko: '낮음' },
};

type Result = { report: Summary; shots: Record<string, string>; missed?: number[] };
type Refused = { host: string; reason?: string; status?: number | null };
type State =
  | { kind: 'idle' }
  | { kind: 'running'; started: number }
  | { kind: 'error'; code?: string; message?: string; retryAfter?: number; offline?: boolean }
  | { kind: 'not-diagnosed'; refused: Refused }
  | { kind: 'done'; result: Result };

// The address stays in the fragment (#url=...), which the browser never sends, so a reload or a shared link does not
// put it in a request line or a server log. Links made before that used ?url=, and those still open.
function addressInLocation(): string {
  const hash = new URLSearchParams(window.location.hash.slice(1)).get('url');
  return (hash ?? new URLSearchParams(window.location.search).get('url') ?? '').slice(0, 2048);
}

function keepAddress(url: string) {
  const next = new URL(window.location.href);
  next.search = '';
  next.hash = url ? new URLSearchParams({ url }).toString() : '';
  window.history.replaceState(null, '', next);
}

export function Diagnose({ ruleCount, aside }: { ruleCount: number; aside?: React.ReactNode }) {
  const t = useT();
  const { lang } = useLang();
  const [url, setUrl] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [elapsed, setElapsed] = useState(0);
  const resultRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (state.kind !== 'running') return;
    const id = setInterval(() => setElapsed(Math.round((Date.now() - state.started) / 1000)), 1000);
    return () => clearInterval(id);
  }, [state]);

  useEffect(() => {
    const kept = addressInLocation();
    if (!kept) return;
    setUrl(kept);
    if (window.location.search) keepAddress(kept);
  }, []);

  useEffect(() => {
    if (state.kind === 'done' || state.kind === 'not-diagnosed') resultRef.current?.focus();
  }, [state]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (state.kind === 'running') return;
    setElapsed(0);
    setState({ kind: 'running', started: Date.now() });
    keepAddress(url.trim());
    try {
      const res = await fetch('/api/diagnose', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) });
      const data = await res.json().catch(() => null);
      const error = data?.error;
      if (error?.code === 'not-diagnosed') {
        setState({ kind: 'not-diagnosed', refused: { host: safeHost(withScheme(url.trim())), reason: error.reason, status: error.status } });
        return;
      }
      if (!res.ok || !data || !data.report) {
        setState({ kind: 'error', code: error?.code, message: error?.message, retryAfter: Number(res.headers.get('retry-after')) || undefined });
        return;
      }
      setState({ kind: 'done', result: data });
    } catch {
      setState({ kind: 'error', offline: true });
    }
  }

  const errorLine =
    state.kind !== 'error'
      ? ''
      : state.offline
        ? t({ en: 'Could not reach the server. Check your connection.', ko: '서버에 닿지 못했습니다. 연결을 확인해 주세요.' })
        : errorText(state.code, state.message, state.retryAfter, lang);

  return (
    <>
      <section className="hero" aria-labelledby="intro-title">
        <div className="hero-copy">
          <h1 id="intro-title">{t({ en: 'How much of this screen is slop?', ko: '이 화면은 얼마나 슬롭일까요' })}</h1>
          <p className="lede">
            {t({
              en: `Paste an address. Taster opens the page at 1440 and 390 wide and runs every rule it can measure out of ${ruleCount}, in a real browser. It takes about 20 seconds.`,
              ko: `주소를 넣으면 1440 폭과 390 폭으로 페이지를 열고, 규칙 ${ruleCount}개 중 잴 수 있는 규칙을 모두 실제 브라우저로 돌립니다. 20초쯤 걸립니다.`,
            })}
          </p>
          <form className="probe" onSubmit={submit}>
            <label htmlFor="target" className="visually-hidden">{t({ en: 'Site address', ko: '사이트 주소' })}</label>
            <div className="probe-row">
              <input
                id="target"
                name="url"
                type="text"
                inputMode="url"
                autoComplete="url"
                spellCheck={false}
                placeholder="example.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
              <button type="submit" disabled={state.kind === 'running'}>
                {state.kind === 'running' ? t({ en: 'Opening', ko: '여는 중' }) : t({ en: 'Diagnose', ko: '진단하기' })}
              </button>
            </div>
            <p className="fineprint">
              {t({
                en: 'The address and the result are not stored. For an address that does not open, only the host name stays briefly in the error log. Only public http and https addresses are opened.',
                ko: '넣은 주소와 결과를 따로 저장하지 않습니다. 열지 못한 주소는 호스트 이름만 오류 기록에 잠시 남습니다. 공개된 http, https 주소만 엽니다.',
              })}
            </p>
            <p className="examples">
              {t({ en: 'Try an example', ko: '예시로 해 보기' })}{' '}
              <button type="button" className="example" onClick={() => setUrl(`${window.location.origin}/fixtures/slop.html`)}>
                {t({ en: 'a slop page', ko: '슬롭 예시 페이지' })}
              </button>{' '}
              <button type="button" className="example" onClick={() => setUrl(`${window.location.origin}/fixtures/clean.html`)}>
                {t({ en: 'a clean page', ko: '깨끗한 예시 페이지' })}
              </button>
            </p>
          </form>
          <p className="status" role="status" aria-live="polite">
            {state.kind === 'running'
              ? t({ en: `Opening the page. ${elapsed} s so far.`, ko: `페이지를 여는 중입니다. ${elapsed}초 지났습니다.` })
              : ''}
            {errorLine}
          </p>
        </div>
        {aside}
      </section>

      {state.kind === 'done' ? (
        <Report result={state.result} sectionRef={resultRef} />
      ) : state.kind === 'not-diagnosed' ? (
        <NotDiagnosed refused={state.refused} sectionRef={resultRef} />
      ) : null}
    </>
  );
}

function Report({ result, sectionRef }: { result: Result; sectionRef: React.RefObject<HTMLElement | null> }) {
  const t = useT();
  const { report, shots } = result;
  const host = safeHost(report.url);
  const missed = result.missed ?? [];
  const noShot = report.widths.filter((w) => !shots[w]);
  return (
    <section className="report" aria-labelledby="report-title" tabIndex={-1} ref={sectionRef}>
      <h2 id="report-title">{t({ en: `${host}, diagnosed`, ko: `${host} 진단 결과` })}</h2>
      <p className="verdict">
        {report.rulesHit === 0
          ? t({ en: `None of the ${report.measured} measurable rules was hit.`, ko: `잴 수 있는 규칙 ${report.measured}개에 하나도 걸리지 않았습니다.` })
          : t({ en: `${report.rulesHit} of the ${report.measured} measurable rules were hit.`, ko: `잴 수 있는 규칙 ${report.measured}개 중 ${report.rulesHit}개에 걸렸습니다.` })}
      </p>
      {report.rulesHit ? (
        <p className="report-note">{t({ en: 'Hitting a rule does not mean an AI made the page.', ko: '규칙 하나에 걸렸다고 AI 가 만들었다는 뜻은 아닙니다.' })}</p>
      ) : null}
      {missed.length || noShot.length ? (
        <p className="report-note">
          {missed.length
            ? t({
                en: `The page did not finish opening at ${missed.join(', ')} wide in time, so this shows what was measured at ${report.widths.join(', ')}. `,
                ko: `${missed.join(', ')} 폭은 시간 안에 다 열지 못해, ${report.widths.join(', ')} 폭에서 잰 결과만 보여 줍니다. `,
              })
            : ''}
          {noShot.length
            ? t({ en: `At ${noShot.join(', ')} wide the page did not paint, so there is no capture.`, ko: `${noShot.join(', ')} 폭은 화면이 그려지지 않아 캡처가 빠졌습니다.` })
            : ''}
        </p>
      ) : null}

      <div className="shots">
        {report.widths.map((w) =>
          shots[w] ? (
            <figure key={w} className={w >= 1000 ? 'shot shot-wide' : 'shot shot-narrow'}>
              <figcaption>{t({ en: `${w} wide, findings outlined in red`, ko: `${w} 폭, 빨간 테두리가 걸린 곳` })}</figcaption>
              <div className="shot-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shots[w]} alt={t({ en: `${host} opened ${w} wide, findings outlined`, ko: `${host} 를 ${w} 폭으로 연 화면, 걸린 요소에 테두리 표시` })} width={w} />
              </div>
            </figure>
          ) : null,
        )}
      </div>

      {report.rules.length ? (
        <ol className="hits">
          {report.rules.map((r) => (
            <li key={r.ruleId} className="hit">
              <p className="hit-head">
                <code>{r.ruleId}</code>
                <span className="hit-name" lang="en">{r.name}</span>
              </p>
              <p className="hit-meta">
                {t({
                  en: `${report.widths.map((w) => `${r.counts[w] ?? 0} at ${w}`).join(', ')}, severity ${SEVERITY[r.severity].en}`,
                  ko: `${report.widths.map((w) => `${w} 폭 ${r.counts[w] ?? 0}곳`).join(', ')}, 심각도 ${SEVERITY[r.severity].ko}`,
                })}
              </p>
              {r.fix_patterns.length ? (
                <p className="hit-fix">
                  {t({ en: 'Fix patterns', ko: '고치는 패턴' })}{' '}
                  {r.fix_patterns.map((p, i) => (
                    <span key={p}>
                      {i ? ', ' : ''}
                      <code>{p}</code>
                    </span>
                  ))}
                </p>
              ) : null}
              <details className="hit-where">
                <summary>{t({ en: 'Where it was found', ko: '어디서 걸렸나' })}</summary>
                <p className="hit-advice" lang="en">{r.fix}</p>
                <ul>
                  {r.findings.map((f) => (
                    <li key={`${f.width}-${f.selector}`}>
                      <code>{f.selector}</code>
                      {typeof f.evidence === 'string' ? <code className="hit-evidence">{f.evidence}</code> : null}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ol>
      ) : null}

      <p className="byeye">
        {t({
          en: `${report.judgeByEye.length} rules are judged by eye and were not measured: `,
          ko: `눈으로 봐야 하는 규칙 ${report.judgeByEye.length}개는 재지 않았습니다: `,
        })}
        {report.judgeByEye.join(', ')}
      </p>
    </section>
  );
}

// A bot check, a block or error page came back instead of the site. Nothing was measured, so there is no picture and no
// list: the answer is only that, and why.
function NotDiagnosed({ refused, sectionRef }: { refused: Refused; sectionRef: React.RefObject<HTMLElement | null> }) {
  const t = useT();
  const { lang } = useLang();
  return (
    <section className="report" aria-labelledby="report-title" tabIndex={-1} ref={sectionRef}>
      <h2 id="report-title">{t({ en: `${refused.host} was not diagnosed`, ko: `${refused.host} 는 진단하지 않았습니다` })}</h2>
      <p className="verdict">{notDiagnosedText(refused.reason, refused.status, lang)}</p>
      <p className="report-note">
        {t({
          en: 'Try an address that opens without a bot check or a sign in, or add Taster to your coding agent and diagnose a local build you started yourself.',
          ko: '봇 확인이나 로그인 없이 열리는 주소로 다시 해 보거나, 코딩 에이전트에 Taster 를 넣고 직접 띄운 로컬 빌드를 진단하세요.',
        })}
      </p>
    </section>
  );
}

export function CopyLine({ text = INSTALL }: { text?: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="copyline">
      {/* Scrolls sideways on a phone, so it takes focus and the arrow keys can scroll it. */}
      <pre tabIndex={0} aria-label={t({ en: 'Install command', ko: '설치 명령' })}>
        <code>{text}</code>
      </pre>
      <button type="button" className="copy" onClick={copy}>
        {copied ? t({ en: 'Copied', ko: '복사됨' }) : t({ en: 'Copy', ko: '복사' })}
      </button>
    </div>
  );
}

// The same default as lib/net-guard.ts parseTarget: an address without a scheme is https.
function withScheme(url: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`;
}

function safeHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

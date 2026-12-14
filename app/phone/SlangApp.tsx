'use client';
import { recordPlay } from '../activityPlay';
import { useEffect, useMemo, useState } from 'react';
import { SLANG, SLANG_CATS, slangOfDay, slangQuiz, type SlangCat } from '../slang';
import { dayOf, finishSlangQuiz, hit, QUIZ_N, useGame } from '../store';
import { Empty, Head } from './ui';
/* 2026-11-27: the "hear it in Cantonese" button went with the Cantonese category (slang.ts); speak.ts is still there for anything else that reads aloud */
import { TERMS, TERM_CATS, TERM_SOURCES, hotNow, isHistory, isHot, isNational, isRough, type Term } from '../corpus';

const KEY = 'szlife3d_slang';
const load = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

/** 黑话小考：每天五道题，看解释选词。答完当场对答案，交卷一天只算一次 */
function Quiz({ day, done }: { day: number; done: boolean }) {
  const qs = useMemo(() => slangQuiz(day, QUIZ_N), [day]);
  const [open, setOpen] = useState(false); const [picked, setPicked] = useState<number[]>([]);
  const i = picked.length, right = picked.filter((p, k) => p === qs[k].answer).length;
  if (done && !open) return <div className="quiz-bar passed">✓ You passed today's slang quiz. Come back tomorrow</div>;
  if (!open) return <button className="quiz-bar" onClick={() => { recordPlay('game:slang', 'selected'); setPicked([]); setOpen(true); }}>📝 Slang quiz · Today: {QUIZ_N} questions. See how "local" you are</button>;
  if (i >= qs.length) return (
    <div className="quiz">
      <b>Correct: {right} / {qs.length}</b>
      {qs.map((q, k) => <p key={k} className={picked[k] === q.answer ? 'ok' : 'no'}>{picked[k] === q.answer ? '✓' : '✗'} {q.options[q.answer]}{picked[k] !== q.answer && <i>(you picked {q.options[picked[k]]})</i>}</p>)}
      <button onClick={() => { finishSlangQuiz(right); setOpen(false); }}>Submit</button>
    </div>
  );
  const q = qs[i];
  return (
    <div className="quiz">
      <small>Question {i + 1} of {qs.length} · Which word is this?</small>
      <p className="q">{q.mean}</p>
      <div className="opts">{q.options.map((o, k) => <button key={o} onClick={() => { if (i === 0) recordPlay('game:slang', 'start'); setPicked([...picked, k]); }}>{o}</button>)}</div>
    </div>
  );
}

/** 语料包里的一条词：词、属于哪一类、几个小标记（全国通用 / 历史 / 限时热点 / 有没有来源）、意思、常见在哪 */
function PackTerm({ t, known, toggle }: { t: Term; known: boolean; toggle: () => void }) {
  const src = t.source_ids.map((id) => TERM_SOURCES[id]?.title).filter(Boolean);
  return (
    <div className="slang">
      <div><b>{t.term}</b><span>{TERM_CATS[t.category]?.name || t.category}</span></div>
      <p>{t.meaning}</p>
      <em>
        {isNational(t) && <i className="tagx">Used everywhere, not just in Toronto</i>}
        {isHistory(t) && <i className="tagx old">Historical context: this is about earlier years and doesn't describe things today</i>}
        {isHot(t) && <i className="tagx hot">{hotNow() ? 'Trending in November 2026' : 'Past trend'}</i>}
        {isRough(t) && <i className="tagx rough">Crude / sensitive</i>}
        <i className="tagx">{t.evidence === 'context_supported' ? `Public source: ${src.join('; ') || 'see the word list'}` : 'Editor-compiled, not yet verified'}</i>
        {t.region_context && <i className="tagx">Common in: {t.region_context}</i>}
      </em>
      <button className={known ? 'on' : ''} onClick={toggle}>{known ? '✓ Learned' : 'Learned'}</button>
    </div>
  );
}

/** 多伦多黑话：词典 + 每日一词 + “学会了”打卡 + 每日小考。两本词典：手写的本地口头禅，和语料包里的大词库 */
export default function SlangApp({ back }: { back: () => void }) {
  const day = useGame((s) => dayOf(s.mins)), quizDone = useGame((s) => s.quizDay === dayOf(s.mins));
  const [cat, setCat] = useState<SlangCat | ''>(''); const [q, setQ] = useState(''); const [known, setKnown] = useState<string[]>(load);
  const [pack, setPack] = useState(false), [pcat, setPcat] = useState(''), [rough, setRough] = useState(false);
  const today = slangOfDay(day);
  useEffect(() => { hit('slang'); }, []);
  const list = useMemo(() => SLANG.filter((s) => (!cat || s.cat === cat) && (!q.trim() || (s.w + s.mean + s.eg).includes(q.trim()))), [cat, q]);
  /* 大词库：粗口和敏感词默认不列出来，要自己点开；别的都列，各自带着标记 */
  const packAll = useMemo(() => TERMS.filter((t) => rough || !isRough(t)), [rough]);
  const packList = useMemo(() => packAll.filter((t) => (!pcat || t.category === pcat) && (!q.trim() || (t.term + t.meaning + t.region_context).includes(q.trim()))), [packAll, pcat, q]);
  const toggle = (w: string) => { const next = known.includes(w) ? known.filter((x) => x !== w) : [...known, w]; setKnown(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 存不了就算了 */ } };
  return (
    <div className="ph-app">
      <Head title="Toronto Slang" sub={`Learned ${known.length} / ${SLANG.length + packAll.length}`} onBack={back} />
      <div className="ph-body">
        <div className="slang-day"><small>Word of the day</small><b>{today.w}</b>{today.say && <i>{today.say}</i>}<p>{today.mean}</p><em>{today.eg}</em></div>
        <Quiz day={day} done={quizDone} />
        <div className="chips"><button className={!pack ? 'on' : ''} onClick={() => setPack(false)}>Catchphrases {SLANG.length}</button><button className={pack ? 'on' : ''} onClick={() => setPack(true)}>Full glossary {packAll.length}</button></div>
        <div className="cmt-in" style={{ padding: '0 10px' }}><input value={q} maxLength={20} placeholder="Search a word…" onChange={(e) => setQ(e.target.value)} /></div>
        {!pack ? (
          <>
            <div className="chips"><button className={!cat ? 'on' : ''} onClick={() => setCat('')}>All</button>{(Object.keys(SLANG_CATS) as SlangCat[]).map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{SLANG_CATS[c]}</button>)}</div>
            {list.map((s) => (
              <div className="slang" key={s.w}>
                <div><b>{s.w}</b>{s.say && <i>{s.say}</i>}<span>{SLANG_CATS[s.cat]}</span></div>
                <p>{s.mean}</p><em>{s.eg}</em>
                <button className={known.includes(s.w) ? 'on' : ''} onClick={() => toggle(s.w)}>{known.includes(s.w) ? '✓ Learned' : 'Learned'}</button>
              </div>
            ))}
            {!list.length && <Empty>Word not found.</Empty>}
          </>
        ) : (
          <>
            <div className="chips"><button className={!pcat ? 'on' : ''} onClick={() => setPcat('')}>All</button>{Object.entries(TERM_CATS).map(([id, c]) => <button key={id} className={pcat === id ? 'on' : ''} onClick={() => setPcat(id)}>{c.name}</button>)}</div>
            <div className="note" style={{ margin: '0 10px 8px' }}>This glossary was compiled for the game: some entries cite a public source, and others are still "editor-compiled, not yet verified". Each one is labelled underneath. A source only shows that people use the word this way. It doesn't mean the origin was researched, or that only Torontonians say it.</div>
            {packList.map((t) => <PackTerm key={t.id} t={t} known={known.includes(t.id)} toggle={() => toggle(t.id)} />)}
            {!packList.length && <Empty>Word not found.</Empty>}
            <label className="note" style={{ display: 'block', margin: '8px 10px 14px' }}><input type="checkbox" checked={rough} onChange={(e) => setRough(e.target.checked)} /> Also list crude and sensitive entries (hidden by default; people on the street don't say these)</label>
          </>
        )}
      </div>
    </div>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, KeyRound, Send } from 'lucide-react';
import { contextFor, sources, sourceKeys, type Source } from '@/lib/journal';
import { GeneticPicker } from './GeneticPicker';
import { geneticText, type SelectedFinding } from '@/lib/genetics';
import { Heading, useHealth } from './AppFrame';

const examples = [
  'How do my latest labs compare with the prior panel?',
  'What has changed in my sleep, resting heart rate and HRV?',
  'Summarize my overall health records and suggest questions for my next appointment.'
];
const links = { metrics: '/trends', panels: '/labs', meals: '/food', workouts: '/workouts',
  medications: '/medications', supplements: '/supplements' };

function Connection() {
  const { data } = useHealth();
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function connect(key: string | null) {
    setStatus('');
    setBusy(true);
    try {
      const response = await fetch('/api/assistant/connection', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) });
      const result = await response.json();
      setStatus(response.ok ? (key ? 'Saved. Your first request will check access.' : 'Personal key removed.') : result.error);
      if (response.ok) router.refresh();
    } catch { setStatus('Could not confirm the change.'); }
    finally { setBusy(false); }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const key = String(new FormData(form).get('key'));
    form.reset();
    void connect(key);
  }
  return <details className="hos-pane journal-details" open={data.ai === 'off'}>
    <summary><KeyRound /> {data.ai === 'personal' ? 'Personal OpenAI key saved' :
      data.ai === 'server' ? 'Server OpenAI key configured' : 'Set up OpenAI'}</summary>
    <form className="hos-form" method="post" onSubmit={save}>
      <p>Use a dedicated <a className="hos-link" target="_blank" rel="noreferrer" href="https://platform.openai.com/api-keys">OpenAI API key</a>.
        API usage is billed separately. Health OS encrypts your key on the server. Keep it out of your questions and notes.</p>
      <label>Personal API key<input type="password" autoComplete="off" name="key" required maxLength={503}
        placeholder="sk-…" spellCheck={false} /></label>
      <div className="hos-row">
        <button className="hos-action" disabled={busy}>{data.ai === 'personal' ? 'Replace key' : 'Save key'}</button>
        {data.ai === 'personal' && <button className="hos-link" disabled={busy} type="button" onClick={() => {
          if (confirm('Remove your personal API key from Health OS?')) void connect(null);
        }}>Remove key</button>}
      </div>
      <p role="status">{status}</p>
    </form>
  </details>;
}

export function Assistant() {
  const { data } = useHealth();
  const [days, setDays] = useState(30);
  const [selected, setSelected] = useState<Source[]>([]);
  const [question, setQuestion] = useState('');
  const [genetic, setGenetic] = useState<SelectedFinding[]>([]);
  const [consent, setConsent] = useState(false);
  const genetics = geneticText(genetic);
  const [review, setReview] = useState(false);
  const [answer, setAnswer] = useState<{ question: string; text: string; sources: Source[]; genetic: boolean }>();
  const [followUp, setFollowUp] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const records = contextFor(data, selected, days) + (answer && followUp ?
    '\n\nPrior question and unverified AI response\n' + answer.question + '\n' + answer.text : '');
  const ready = data.ai === 'personal' || data.ai === 'server';
  function choose(k: Source) {
    setSelected(selected.includes(k) ? selected.filter(item => item !== k) : [...selected, k]);
  }
  async function send() {
    if (!review || !ready || !question.trim() || busy || (genetics && !consent)) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/assistant', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Health-Account': data.account },
        body: JSON.stringify({ question, records, reviewed: true,
          ...(genetics && consent ? { genetic: { text: genetics, consent: true } } : {}) }) });
      const result = await response.json();
      if (!response.ok) return setError(result.error ?? 'Could not get an answer.');
      setAnswer({ text: result.answer, sources: selected, question, genetic: !!genetics });
      setGenetic([]); setConsent(false);
      setQuestion('');
      setReview(false);
      setFollowUp(false);
    } catch { setError('Could not get an answer. Try again later.'); }
    finally { setBusy(false); }
  }
  return <>
    <Heading label="Private records">Ask Health OS</Heading>
    {data.source === 'demo' ? <p className="hos-pane">Connect your private account to enable the assistant.</p> : <>
      <Connection />
      <div className="journal-columns">
        <div className="hos-pane hos-form">
          <h2>{review ? 'Review before sharing' : 'What would you like to know?'}</h2>
          {review ? <>
            <p className="journal-copy">{question}</p>
            <h3>Records to send</h3>
            <pre className="journal-copy journal-review">{records || (genetics ? 'Genetics only' : 'Question only. No records selected.')}</pre>
            {genetics && <>
              <h3>Genetic findings for this question</h3>
              <pre className="journal-copy journal-review">{genetics}</pre>
              <label className="journal-consent"><input type="checkbox" checked={consent} disabled={busy}
                onChange={e => setConsent(e.target.checked)} />Share these genetic findings with OpenAI for this question.</label>
            </>}
            <p>The question and text above will go to OpenAI. API charges may apply.
              Health OS does not save this conversation. <Link href="/privacy" className="hos-link">Privacy details</Link></p>
            {records.length + genetics.length > 40000 && <p>Select fewer records to fit this request.</p>}
            <div className="hos-row">
              <button className="hos-action" disabled={!ready || busy || (!!genetics && !consent) || records.length + genetics.length > 40000} onClick={send}>
                <Send />{busy ? 'Asking…' : 'Send to OpenAI'}</button>
              <button className="hos-link" disabled={busy} onClick={() => { setReview(false); setConsent(false); setError(''); }}>Edit</button>
            </div>
          </> : <>
            <label>Your question<textarea rows={4} maxLength={1200} value={question} onChange={e => setQuestion(e.target.value)}
              placeholder="What trends should I bring up at my next visit?" /></label>
            <h3>Choose records to include</h3>
            <div className="hos-tags">{sourceKeys.map(k => <button key={k} aria-pressed={selected.includes(k)}
              onClick={() => choose(k)}>{selected.includes(k) && <Check />}{sources[k]}</button>)}</div>
            <GeneticPicker selected={genetic} change={setGenetic} />
            <label>Recent activity and measurements<select value={days} onChange={e => setDays(Number(e.target.value))}>
              {[7, 30, 90].map(n => <option key={n} value={n}>Last {n} days</option>)}</select></label>
            <p className="hos-note">Includes available summaries, selected logs and up to three latest lab panels regardless of date.
              No files or record notes are included. Review the exact text before sending.</p>
            {answer && !answer.genetic && <button className="hos-link" aria-pressed={followUp} onClick={() => setFollowUp(!followUp)}>
              {followUp ? '✓ Including previous exchange' : 'Include previous exchange'}</button>}
            <button className="hos-action" disabled={!question.trim()} onClick={() => setReview(true)}>Review request <ArrowRight /></button>
          </>}
          {!ready && <p className="hos-note">Save a key above to send a request or read a workout photo.</p>}
          {error && <p role="alert">{error}</p>}
        </div>
        <section className="hos-pane hos-stack" aria-live="polite">
          {answer ? <>
            <div className="hos-between"><h2>Answer</h2>
              <button className="hos-link" disabled={busy || review} onClick={() => { setAnswer(undefined); setFollowUp(false); }}>Clear</button></div>
            <h3>{answer.question}</h3><div className="journal-copy">{answer.text}</div>
            <div className="hos-tags">{answer.genetic && <Link href="/genetics">Genetics</Link>}{answer.sources.map(k => <Link key={k} href={links[k]}>{sources[k]}</Link>)}</div>
          </> : <>
            <h2>Start with a question</h2>
            {examples.map((example, index) => <button key={example} disabled={review} className="journal-example"
              onClick={() => { setQuestion(example); setGenetic([]); setConsent(false); setSelected(index === 0 ? ['panels'] : index === 1 ? ['metrics'] : [...sourceKeys]); }}>
              {example}<ArrowRight /></button>)}
          </>}
          <p className="hos-source">AI can make mistakes. Check the original records and discuss decisions with your clinician.
            For emergencies, contact local emergency services.</p>
        </section>
      </div>
    </>}
  </>;
}

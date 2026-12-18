'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { Activity, LogOut, Menu, Moon, Plus, Search, Sparkles, Sun, X } from 'lucide-react';
import { useColorMode } from '@/app/providers';
import { markers, timeline, type Snapshot } from '@/lib/health';
import type { HealthEvent } from '@/lib/types';

const primary = { dashboard: 'Today', trends: 'Trends', 'blood-pressure': 'Blood pressure', labs: 'Labs', food: 'Food', timeline: 'Timeline' };
const groups = {
  Overview: { ...primary, ask: 'Ask', insights: 'What changed', goals: 'My progress', visit: 'Visit summary' },
  Records: { oura: 'Oura', scale: 'Scale', genetics: 'Genetics', vitals: 'Vitals', workouts: 'Workouts', medications: 'Medications',
    supplements: 'Supplements', documents: 'Documents' },
  Manage: { vault: 'Health vault · Obsidian', add: 'Add record', imports: 'Import data', settings: 'Settings' }
};

type HealthContext = {
  data: Snapshot; name: string; events: HealthEvent[]; pins: string[];
  togglePin: (id: string) => void;
};
const Health = createContext<HealthContext | null>(null);
export function useHealth() {
  const value = useContext(Health);
  if (!value) throw new Error('Missing Health OS layout');
  return value;
}

export function Heading({ label, children, action }: { label: string; children: ReactNode; action?: ReactNode }) {
  return <div className="hos-between">
    <div><div className="hos-overline">{label}</div><h1>{children}</h1></div>
    {action}
  </div>;
}

function Navigation({ close }: { close: () => void }) {
  const { data, events } = useHealth();
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const matches = (s: string) => s.toLowerCase().includes(term);
  const results = term ? [
    ...Array.from(markers(data.panels).values(), (group, i) => ({
      text: group[0].testName + ' · Labs', href: '/labs?marker=' + i
    })),
    ...events.map(evt => ({
      text: evt.title + ' · ' + evt.eventAt, href: '/timeline?event=' + encodeURIComponent(evt.id)
    })),
    ...(data.meals ?? []).map(m => ({ text: 'Food · ' + m.summary + ' · ' + m.date, href: '/food?day=' + m.date })),
    ...data.documents.map(doc => ({ text: doc.fileName, href: '/documents' })),
    ...data.vitals.map(v => ({ text: 'Vitals · ' + v.measuredAt + ' ' + (v.dailyNotes ?? ''), href: '/vitals' }))
  ].filter(r => matches(r.text)).slice(0, 12) : [];
  const sections = Object.entries(groups).map(([title, items]) => ({
    title, entries: Object.entries(items).filter(([, text]) => matches(text))
  })).filter(group => group.entries.length);

  return <div className="hos-menu">
    <div className="hos-between"><h2>Health OS</h2>
      <button className="hos-round" onClick={close} aria-label="Close menu"><X /></button>
    </div>
    <label className="hos-row"><Search />
      <input placeholder="Find a page, marker or record" aria-label="Search Health OS"
        value={query} onChange={e => setQuery(e.target.value)} />
    </label>
    {results.length > 0 && <div><h3>Records</h3>{results.map((r, i) =>
      <Link key={i} href={r.href} onClick={close}>{r.text}</Link>)}</div>}
    {sections.map(({ title, entries }) => <div key={title}><h3>{title}</h3>
      {entries.map(([path, title]) => <Link key={path} href={'/' + path} onClick={close}>{title}</Link>)}
    </div>)}
    {!sections.length && !results.length && <p role="status">No matching records.</p>}
    <button className="hos-link" onClick={() => void signOut({ callbackUrl: '/signin' })}>
      <LogOut /> Sign out
    </button>
  </div>;
}

export function AppFrame({ data, name, children }: { data: Snapshot; name: string; children: ReactNode }) {
  const pathname = usePathname();
  const { mode, toggleMode } = useColorMode();
  const [menu, setMenu] = useState(false);
  const [pins, setPins] = useState<string[]>([]);
  const events = useMemo(() => timeline(data), [data]);
  const togglePin = (id: string) => setPins(items => items.includes(id)
    ? items.filter(item => item !== id) : [...items, id]);

  return <Health.Provider value={{ name, data, events, pins, togglePin }}>
    <div className="health" data-theme={mode}>
      <div className="hos-shell">
        <header className="hos-header">
          <Link className="hos-brand" href="/dashboard"><span><Activity /></span>Health OS</Link>
          <nav aria-label="Primary">
            {Object.entries(primary).map(([path, title]) =>
              <Link key={path} href={'/' + path} aria-current={pathname === '/' + path ? 'page' : undefined} aria-label={title}>
                {path === 'blood-pressure' ? <><span className="long-bp">{title}</span><span className="short-bp">BP</span></> : title}
              </Link>)}
          </nav>
          <div className="hos-tools">
            {data.source === 'demo' && <span className="hos-demo">Demo data</span>}
            <Link href="/ask" aria-label="Ask" title="Ask" className="hos-round ask-shortcut"
              aria-current={pathname === '/ask' ? 'page' : undefined}><Sparkles /></Link>
            {data.source === 'database' && <Link href="/add" className="hos-round" aria-label="Add record"><Plus /></Link>}
            <button className="hos-round" aria-label={'Switch to ' + (mode === 'dark' ? 'light' : 'dark') + ' mode'} onClick={toggleMode}>
              {mode === 'dark' ? <Sun /> : <Moon />}
            </button>
            <button className="hos-round" aria-label="Search and menu" aria-expanded={menu} onClick={() => setMenu(true)}>
              <Menu />
            </button>
          </div>
        </header>
        {menu && <dialog className="hos-dialog" aria-label="Navigation" ref={node => {
          if (node && !node.open) {
            node.showModal();
            node.querySelector('input')?.focus();
          }
        }} onCancel={() => setMenu(false)} onClick={e => { if (e.target === e.currentTarget) setMenu(false); }}>
          <Navigation close={() => setMenu(false)} />
        </dialog>}
        <main className="hos-main">{children}</main>
      </div>
    </div>
  </Health.Provider>;
}

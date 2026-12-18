'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Download, FolderOpen } from 'lucide-react';
import { Heading, useHealth } from './AppFrame';

export function Vault() {
  const { data } = useHealth();
  const [include, setInclude] = useState(false);
  const [genetics, setGenetics] = useState(false);
  const [pdf, setPdf] = useState(false);
  return <>
    <Heading label="Obsidian" action={data.source === 'database' &&
      <Link className="hos-action" href="/add?type=event">Add a note</Link>}>Health vault</Heading>
    <div className="journal-columns">
      <section className="hos-pane hos-stack">
        <div className="hos-row"><FolderOpen /><h2>Linked Markdown notes</h2></div>
        <p>Download your account history as a ZIP. Daily notes link to lab panels, food, workouts, medications,
          supplements, documents and timeline entries. The lab history groups matching markers and units.</p>
        <div className="hos-tags">{Object.entries({ labs: 'Lab results', food: 'Food', workouts: 'Workouts',
          timeline: 'Timeline', documents: 'Documents' }).map(([url, title]) =>
          <Link key={url} href={'/' + url}>{title}</Link>)}</div>
        {data.source === 'database' ? <>
          <form action="/api/vault" method="post" className="hos-stack" autoComplete="off">
          <input type="hidden" name="account" value={data.account} />
          <label className="journal-consent"><input type="checkbox" name="files" value="yes" checked={include} onChange={e => setInclude(e.target.checked)} />
            Include general photos and PDFs</label>
          <label className="journal-consent"><input type="checkbox" name="genetics" value="include" checked={genetics}
            onChange={e => { setGenetics(e.target.checked); setPdf(false); }} />
            Include all Genetics findings and private clinical review notes</label>
          {genetics && <label className="journal-consent"><input type="checkbox" name="geneticFiles" value="include"
            checked={pdf} onChange={e => setPdf(e.target.checked)} />
            Include full genetic PDFs, even details outside your selected findings</label>}
          <p className="hos-note">The ZIP is unencrypted. Save it somewhere private and check your device’s sync settings.</p>
          <button className="hos-action" type="submit"><Download />Download vault</button>
          </form>
        </> : <p>Exports require a private account.</p>}
      </section>
      <section className="hos-pane hos-stack">
        <h2>Open your vault</h2>
        <p>1. Unzip the download into a new folder. Keep the Health OS folder inside it.</p>
        <p>2. In Obsidian, choose <b>Open folder as vault</b> and select the new outer folder.</p>
        <p>3. Open <b>Health OS → Start here</b>. Create a separate Personal folder for your own notes.</p>
        <p className="hos-source">Each download is a snapshot. Edits in Obsidian stay there. Back up your vault before replacing
          the generated Health OS folder with a newer export.</p>
      </section>
    </div>
  </>;
}

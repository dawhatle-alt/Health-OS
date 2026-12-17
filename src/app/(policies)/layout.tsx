import type { ReactNode } from 'react';
import Link from 'next/link';
import { Activity, ArrowUpRight } from 'lucide-react';
import styles from './policy.module.css';

export default function PolicyLayout({ children }: { children: ReactNode }) {
  return (
    <div id="top" className={styles.page}>
      <header className={styles.masthead}>
        <div className={styles.row}>
          <span className={styles.brand}><Activity aria-hidden="true" /> Health OS</span>
          <Link href="/" prefetch={false}>Open Health OS <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </header>
      <main className={styles.article}>
        {children}
        <section id="contact" className={styles.contact}>
          <h2>Contact Health OS</h2>
          <p>
            For help, privacy requests or questions about these policies, email{' '}
            <a href="mailto:darrell@fortessai.com">darrell@fortessai.com</a>.
            Please leave medical details, passwords and access tokens out of your message.
          </p>
        </section>
      </main>
      <footer className={styles.row}>
        <nav aria-label="Policies">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
        </nav>
        <a href="#top">Back to top ↑</a>
      </footer>
    </div>
  );
}

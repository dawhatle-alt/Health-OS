import Link from 'next/link';

export const metadata = {
  title: 'Terms of Service · Health OS',
  description: 'Terms for personal use of Health OS and its optional integrations.'
};

export default function TermsPage() {
  return (
    <>
      <h1>Terms of Service</h1>
      <time dateTime="2026-12-16">Last updated December 16, 2026</time>
      <p>
        Health OS helps you organize personal health records and review trends.
        These terms apply when you use the private dashboard. The{' '}
        <Link href="/privacy">Privacy Policy</Link> explains how Health OS handles your information.
      </p>

      <h2>Using your account</h2>
      <p>
        Access is limited to approved Google accounts. Use your own account, keep your
        sign-in details private and sign out on shared devices. Only enter records you
        have permission to use. Do not share access, attempt to view another person’s
        records or interfere with the service.
      </p>

      <h2>Understanding the information</h2>
      <p>
        Health OS provides information for personal reference. It does not diagnose or
        treat medical conditions, provide medical advice or monitor emergencies.
        Measurements, imports and summaries can be incomplete, delayed or inaccurate.
        Check important values and units against the original records and discuss health
        decisions with a qualified professional.
      </p>

      <h2>Connected services</h2>
      <p>
        Google and Oura have their own terms and privacy policies. Where Oura sync is
        available, it is optional and limited to the permissions you grant. You may
        revoke access at any time. The <Link href="/privacy">Privacy Policy</Link> explains
        how to stop sharing and request deletion. Health OS is independent of Oura.
      </p>

      <h2>Availability and your records</h2>
      <p>
        Features and third-party services can change or become unavailable. Keep original
        copies of important records. You may stop using Health OS at any time and{' '}
        <a href="#contact">contact the operator</a> to request account closure and data deletion.
      </p>

      <h2>Warranties and limits of liability</h2>
      <p>
        Health OS is provided as available, without a guarantee of uninterrupted service
        or accuracy. To the extent permitted by law, Health OS disclaims on behalf of its
        third-party providers, including Oura, all express and implied warranties, including
        merchantability, fitness for a particular purpose and noninfringement.
      </p>
      <p>
        To the extent permitted by law, those providers have no liability for indirect,
        special, consequential or punitive damages arising from the use of Health OS.
        These terms preserve all rights that applicable law does not allow you to waive.
      </p>

      <h2>Changes to these terms</h2>
      <p>
        Updated terms will appear on this page with a revised date. If you disagree with
        the terms, discontinue use of the dashboard and disconnect any linked services.
      </p>
    </>
  );
}

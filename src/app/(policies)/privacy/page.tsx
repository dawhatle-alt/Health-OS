import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy · Health OS',
  description: 'How Health OS handles your records, Oura data and privacy requests.'
};

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <time dateTime="2026-12-17">Last updated December 17, 2026</time>
      <p>
        Health OS is a private dashboard for organizing your health records. You choose what
        to enter or import. You can <a href="#contact">request a copy or deletion</a> of your
        records at any time.
      </p>

      <h2>Account and device information</h2>
      <p>
        Google provides your verified email and basic profile when you sign in. Health OS checks
        your email against its list of approved accounts and uses your name and email to identify
        your records. Session cookies keep you signed in.
      </p>
      <p>
        Your browser stores your display preference and any goals you set, such as a target
        weight or sleep duration. These can remain after sign-out. Clear this site’s data on
        each device to remove local copies.
      </p>

      <h2>Health records and imports</h2>
      <p>
        Your account can include vital signs, lab results, medications, supplements, workouts,
        notes and document details. Health OS uses these records to display your history,
        compare trends and prepare visit summaries.
      </p>
      <p>
        When you import a CSV or JSON file, Health OS can store the file name, import history,
        original data rows and measurements derived from them. Remove unrelated columns before
        importing. A file import does not give Health OS ongoing access to your Oura account.
      </p>

      <h2>Food, attachments and vault exports</h2>
      <p>
        Meal entries, photos and PDFs you save are stored in the database for your account.
        The upload form converts photos to JPEG on your device. Visible faces and text may remain.
        Check a file before uploading it. Obsidian exports are unencrypted ZIP archives with linked
        Markdown notes. You choose whether to include attachments. You control downloaded copies
        and any services you use to sync them.
      </p>
      <h2>Genetic information</h2>
      <p>
        Review files open locally in your browser. When you confirm an import, Health OS saves the selected
        findings and, only if requested, the entire original PDF. A PDF can include information about relatives
        or findings you left unselected. The server encrypts these records and your clinical review notes
        separately from general documents. Deleting a report removes the active copy and its PDF.
        Backups and copies already exported or shared are outside this control.
      </p>
      <p>
        Genetic information is excluded from general record selections. Sending selected findings to OpenAI
        requires a separate confirmation for each question. The Genetics picker excludes your PDF and notes.
        Obsidian export of genetic notes requires an explicit selection, with a separate option for PDFs.
      </p>
      <h2>Optional AI assistance</h2>
      <p>
        When you confirm an AI request we send the reviewed question and selected text, or the
        selected workout photo, or your meal photo and optional ingredient details, to OpenAI.
        Health OS re-encodes meal photos on your device. It does not save the meal image. Only a food entry
        you choose to save is added to your log. Check all estimates before saving. We request that responses not be stored. Health OS
        does not write conversations to the database. A draft becomes a record only when you
        save it. OpenAI may retain content for abuse monitoring under its{' '}
        <a href="https://developers.openai.com/api/docs/guides/your-data">API data controls</a>.
      </p>
      <p>
        API usage can incur charges. Health OS can use a server key or a personal API key
        encrypted on the server. Remove a saved key on the Ask page. Removing it from Health OS
        does not revoke it with OpenAI. We store a daily request count to limit usage.
        Review any AI output against your original records.
      </p>

      <h2>Optional Oura connection</h2>
      <p>
        Where direct sync is available, connecting Oura requires separate permission.
        Depending on what you authorize, Health OS may retrieve historical and new sleep,
        readiness, activity, heart rate, workout, stress, blood oxygen and heart health
        measurements. It uses these to update your personal dashboard and trends.
      </p>
      <p>
        You can withdraw access at any time in the Oura app under Settings → App Integrations.
        Revocation ends permission to collect and use connected data. To remove records
        already stored in Health OS, including manual imports, request deletion below.
      </p>

      <h2>Storage and service providers</h2>
      <p>
        Health OS stores records in a server-side database associated with your account.
        Vercel hosts the site. Hosting and database providers process information to run the
        service, and technical logs may include IP addresses, requested paths and errors.
        Google handles sign-in. Oura handles authorization for any direct connection.
      </p>
      <p>
        Health OS does not sell your health information or use it for advertising.
        Service providers process data as needed to provide the service. Health OS may also
        disclose information if required by law. If you print, download or share a summary, you
        control those copies.
      </p>

      <h2>Retention, access and deletion</h2>
      <p>
        Health OS retains records only as long as needed to provide the history and trends
        you request. You can review your records in the dashboard. To request access, a correction,
        an end to processing or deletion, <a href="#contact">email the operator</a> from your
        sign-in address. Identify the request without including health information.
      </p>
      <p>
        For data obtained through the Oura API, processing must stop immediately when you
        withdraw consent, and deletion requests must be completed within 72 hours. Deleting
        your Health OS records leaves your original Oura account and records intact.
      </p>
      <p>
        Changes to this policy will appear here with a revised date. See also the{' '}
        <Link href="/terms">Terms of Service</Link>.
      </p>
    </>
  );
}

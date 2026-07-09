'use client';

import { ModulePage } from '@/components/ModulePage';
import { documents } from '@/lib/demo-data';

const rows = documents.map((document) => ({
  ...document,
  size: `${(document.sizeBytes / 1024 / 1024).toFixed(1)} MB`
}));

export default function DocumentsPage() {
  return (
    <ModulePage
      title="Documents"
      subtitle="Secure upload workflow for PDFs, images, and CSVs with category, metadata, storage path, and record linking."
      primaryAction="Upload document"
      secondaryAction="Import CSV"
      metrics={[
        { label: 'Documents', value: '3', detail: 'PDF and CSV sources.', trend: 1 },
        { label: 'Categories', value: '3', detail: 'Bloodwork, Oura export, doctor visit.', trend: 1, tone: 'secondary' },
        { label: 'Linked records', value: '2', detail: 'Labs and imports connected.', trend: 1, tone: 'success' },
        { label: 'Review queue', value: '1', detail: 'Lab PDF extraction needs review.', trend: 1, tone: 'warning' }
      ]}
      rows={rows}
      columns={[
        { key: 'title', label: 'Title' },
        { key: 'category', label: 'Category' },
        { key: 'fileName', label: 'File' },
        { key: 'mimeType', label: 'Type' },
        { key: 'size', label: 'Size' },
        { key: 'uploadedAt', label: 'Uploaded' },
        { key: 'notes', label: 'Notes' }
      ]}
      tableTitle="Health document library"
      sidePanelTitle="Upload states"
      sidePanelItems={['Validate MIME type and size before upload.', 'Store private files in Supabase Storage.', 'Link documents to labs, visits, imports, and insights.']}
    />
  );
}

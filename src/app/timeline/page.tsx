'use client';

import { Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import { AppFrame } from '@/components/AppFrame';
import { PageHeader } from '@/components/PageHeader';
import { TimelinePanel } from '@/components/TimelinePanel';
import { documents, events, labPanels, medications, supplements, workouts } from '@/lib/demo-data';

const unifiedEvents = [
  ...events,
  ...labPanels.map((panel) => ({
    id: `timeline-${panel.id}`,
    eventAt: panel.labDate,
    type: 'Lab panel',
    title: panel.panelName,
    description: `${panel.results.length} lab markers from ${panel.provider}.`
  })),
  ...medications.map((item) => ({
    id: `timeline-${item.id}`,
    eventAt: item.startDate,
    type: 'Medication start',
    title: `Started ${item.name}`,
    description: item.purpose
  })),
  ...supplements.map((item) => ({
    id: `timeline-${item.id}`,
    eventAt: item.startDate,
    type: 'Supplement start',
    title: `Started ${item.name}`,
    description: item.purpose
  })),
  ...workouts.slice(0, 6).map((workout) => ({
    id: `timeline-${workout.id}`,
    eventAt: workout.workoutAt,
    type: 'Workout',
    title: workout.type,
    description: `${workout.durationMin} minutes, ${workout.intensity} intensity.`
  })),
  ...documents.map((document) => ({
    id: `timeline-${document.id}`,
    eventAt: document.uploadedAt,
    type: 'Document',
    title: document.title,
    description: document.notes
  }))
].sort((a, b) => b.eventAt.localeCompare(a.eventAt));

export default function TimelinePage() {
  return (
    <AppFrame>
      <PageHeader
        title="Timeline"
        subtitle="Unified chronology for labs, vitals, medication and supplement changes, workouts, symptoms, visits, notes, and documents."
        primaryAction="Add event"
      />
      <Grid container spacing={3}>
        <Grid item xs={12} lg={8}>
          <TimelinePanel events={unifiedEvents} />
        </Grid>
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Timeline filters
              </Typography>
              <Stack spacing={1.5}>
                {['Labs', 'Vitals', 'Medication changes', 'Supplements', 'Workouts', 'Documents', 'Doctor visits'].map((filter) => (
                  <Typography key={filter} sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                    {filter}
                  </Typography>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </AppFrame>
  );
}

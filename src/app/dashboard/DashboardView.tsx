'use client';

import { Box, Card, CardContent, Chip, Grid, Stack, Typography } from '@mui/material';
import { AppFrame } from '@/components/AppFrame';
import { ChartCard } from '@/components/ChartCard';
import { MetricCard } from '@/components/MetricCard';
import { PageHeader } from '@/components/PageHeader';
import { TimelinePanel } from '@/components/TimelinePanel';
import { documents, events } from '@/lib/demo-data';
import { deterministicInsights } from '@/lib/insights';
import type { DashboardData, DashboardMetric } from '@/lib/server/dashboard-data';

const insights = deterministicInsights();

type NumericKey = Exclude<keyof DashboardMetric, 'date'>;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Most recent non-empty value for a field, and its change from the last reading at least a week earlier. */
const latestWithWeekAgo = (metrics: DashboardMetric[], key: NumericKey) => {
  const readings = metrics.filter((metric) => metric[key] !== null);
  const latestReading = readings[readings.length - 1];
  if (!latestReading) return { latest: null, delta: null };

  const latest = latestReading[key] as number;
  const cutoff = Date.parse(latestReading.date) - WEEK_MS;
  const weekAgoReading = [...readings].reverse().find((metric) => Date.parse(metric.date) <= cutoff);
  const delta = weekAgoReading ? latest - (weekAgoReading[key] as number) : null;
  return { latest, delta };
};

const formatDelta = (delta: number | null, unit = '') =>
  delta === null ? 'No reading a week earlier' : `${delta.toFixed(0)}${unit} vs last week`;

export function DashboardView({ data }: { data: DashboardData }) {
  const { metrics, source } = data;
  const chartData = metrics.slice(-45).map((metric) => ({
    date: metric.date.slice(5),
    sleep: metric.sleepScore,
    readiness: metric.readinessScore,
    hrv: metric.hrvMs,
    rhr: metric.restingHeartRateBpm,
    weight: metric.weightLb,
    systolic: metric.systolicBp,
    diastolic: metric.diastolicBp,
    activity: metric.activityScore,
    recovery: metric.readinessScore
  }));
  const sleep = latestWithWeekAgo(metrics, 'sleepScore');
  const hrv = latestWithWeekAgo(metrics, 'hrvMs');
  const weight = latestWithWeekAgo(metrics, 'weightLb');


  return (
    <AppFrame>
      <PageHeader
        title="Health OS"
        subtitle="A private health command center for Oura, labs, vitals, medications, workouts, documents, and timeline evidence."
        primaryAction="Add record"
        secondaryAction="Import data"
      />
      {source === 'demo' && (
        <Chip
          size="small"
          color="warning"
          variant="outlined"
          label="Showing demo data. Import Oura data to see your own."
          sx={{ mb: 2 }}
        />
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="Health score"
            value="82"
            detail="Composite demo score from sleep, recovery, activity, labs, and vitals."
            trend={2}
            tone="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="Sleep"
            value={sleep.latest === null ? '—' : `${sleep.latest}`}
            detail={formatDelta(sleep.delta)}
            trend={sleep.delta ?? 0}
            tone="secondary"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="HRV"
            value={hrv.latest === null ? '—' : `${hrv.latest} ms`}
            detail={formatDelta(hrv.delta, ' ms')}
            trend={hrv.delta ?? 0}
            tone="warning"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="Weight"
            value={weight.latest === null ? '—' : `${weight.latest} lb`}
            detail={weight.latest === null ? 'No weight recorded yet.' : formatDelta(weight.delta, ' lb')}
            trend={weight.delta ?? 0}
            tone="success"
          />
        </Grid>

        <Grid item xs={12} lg={8}>
          <ChartCard
            title="Sleep and readiness"
            subtitle="Daily Oura-style score trend"
            data={chartData}
            dataKey="sleep"
            secondaryKey="readiness"
            type="area"
          />
        </Grid>
        <Grid item xs={12} lg={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                What changed this week?
              </Typography>
              <Stack spacing={2}>
                {insights.slice(0, 4).map((insight) => (
                  <Box key={insight.id}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                      <Chip size="small" label={insight.severity} color={insight.severity === 'watch' ? 'warning' : 'success'} />
                      <Typography variant="subtitle2">{insight.title}</Typography>
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {insight.summary}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <ChartCard title="HRV trend" data={chartData} dataKey="hrv" type="line" />
        </Grid>
        <Grid item xs={12} md={6}>
          <ChartCard title="Resting heart rate" data={chartData} dataKey="rhr" type="line" />
        </Grid>
        <Grid item xs={12} md={6}>
          <ChartCard title="Weight trend" data={chartData} dataKey="weight" type="area" />
        </Grid>
        <Grid item xs={12} md={6}>
          <ChartCard title="Weekly activity and recovery" data={chartData.slice(-14)} dataKey="activity" secondaryKey="recovery" type="bar" />
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Watchlist
              </Typography>
              <Stack spacing={1.5}>
                {[
                  'ApoB improved to 88 mg/dL but remains worth monitoring with LDL-C.',
                  'Sleep duration fell below the 30-day average three times this week.',
                  'Blood pressure rose after a poor sleep night; keep context attached.',
                  'HRV is softer over the last 14 days after higher training load.'
                ].map((item) => (
                  <Box key={item} sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                    <Typography variant="body2">{item}</Typography>
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Recent uploads
              </Typography>
              <Stack spacing={1.5}>
                {documents.map((document) => (
                  <Box key={document.id}>
                    <Typography variant="subtitle2">{document.title}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {document.uploadedAt} · {document.category}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <TimelinePanel events={events} />
        </Grid>
      </Grid>
    </AppFrame>
  );
}


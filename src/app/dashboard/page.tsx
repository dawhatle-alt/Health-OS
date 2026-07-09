'use client';

import { Box, Card, CardContent, Chip, Grid, Stack, Typography } from '@mui/material';
import { AppFrame } from '@/components/AppFrame';
import { ChartCard } from '@/components/ChartCard';
import { MetricCard } from '@/components/MetricCard';
import { PageHeader } from '@/components/PageHeader';
import { TimelinePanel } from '@/components/TimelinePanel';
import { dailyMetrics, documents, events, latestMetric, previousMetric } from '@/lib/demo-data';
import { deterministicInsights } from '@/lib/insights';

const chartData = dailyMetrics.slice(-45).map((metric) => ({
  date: metric.date.slice(5),
  sleep: metric.sleepScore,
  readiness: metric.readinessScore,
  hrv: metric.hrvMs,
  rhr: metric.restingHeartRateBpm,
  weight: metric.weightLb ?? 0,
  systolic: metric.systolicBp ?? 0,
  diastolic: metric.diastolicBp ?? 0,
  activity: metric.activityScore,
  recovery: metric.readinessScore
}));

const insights = deterministicInsights();

export default function DashboardPage() {
  return (
    <AppFrame>
      <PageHeader
        title="Health OS"
        subtitle="A private health command center for Oura, labs, vitals, medications, workouts, documents, and timeline evidence."
        primaryAction="Add record"
        secondaryAction="Import data"
      />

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
            value={`${latestMetric.sleepScore}`}
            detail={`${(latestMetric.sleepScore - previousMetric.sleepScore).toFixed(0)} vs last week`}
            trend={latestMetric.sleepScore - previousMetric.sleepScore}
            tone="secondary"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="HRV"
            value={`${latestMetric.hrvMs} ms`}
            detail={`${(latestMetric.hrvMs - previousMetric.hrvMs).toFixed(0)} ms vs last week`}
            trend={latestMetric.hrvMs - previousMetric.hrvMs}
            tone="warning"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <MetricCard
            label="Weight"
            value={`${latestMetric.weightLb} lb`}
            detail="Trending down across the last 90 days."
            trend={-1}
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
                      {document.uploadedAt} Â· {document.category}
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


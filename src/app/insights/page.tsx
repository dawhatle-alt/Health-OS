'use client';

import Link from 'next/link';
import { Card, CardContent, Chip, Grid, Stack, Typography } from '@mui/material';
import { AppFrame } from '@/components/AppFrame';
import { PageHeader } from '@/components/PageHeader';
import { deterministicInsights } from '@/lib/insights';

const insights = deterministicInsights();

export default function InsightsPage() {
  return (
    <AppFrame>
      <PageHeader
        title="Insights"
        subtitle="Deterministic, source-linked rules only. No medical conclusions are invented; every statement points back to your data."
        primaryAction="Create rule"
      />
      <Grid container spacing={3}>
        {insights.map((insight) => (
          <Grid item xs={12} md={6} key={insight.id}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip
                      size="small"
                      label={insight.severity}
                      color={insight.severity === 'watch' ? 'warning' : insight.severity === 'positive' ? 'success' : 'primary'}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {insight.ruleId}
                    </Typography>
                  </Stack>
                  <Typography variant="h6">{insight.title}</Typography>
                  <Typography color="text.secondary">{insight.summary}</Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    {insight.sources.map((source) => (
                      <Chip key={source.href} component={Link} href={source.href} clickable label={source.label} variant="outlined" />
                    ))}
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </AppFrame>
  );
}

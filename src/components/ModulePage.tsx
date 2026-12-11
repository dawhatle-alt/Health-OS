'use client';

import type { ReactNode } from 'react';
import { Box, Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import { AppFrame } from './AppFrame';
import { ChartCard } from './ChartCard';
import { DataTable, type Column } from './DataTable';
import { MetricCard } from './MetricCard';
import { PageHeader } from './PageHeader';

type ModulePageProps<T extends Record<string, unknown>> = {
  title: string;
  subtitle: string;
  primaryAction: string;
  secondaryAction?: string;
  metrics: { label: string; value: string; detail: string; trend?: number; tone?: 'primary' | 'success' | 'warning' | 'error' | 'secondary' }[];
  chart?: {
    title: string;
    subtitle?: string;
    data: Record<string, string | number>[];
    dataKey: string;
    secondaryKey?: string;
    type?: 'line' | 'area' | 'bar';
  };
  rows: T[];
  columns: Column<T>[];
  tableTitle: string;
  sidePanelTitle?: string;
  sidePanelItems?: string[];
  /** Optional content shown full width above the metric cards. */
  banner?: ReactNode;
};

export function ModulePage<T extends Record<string, unknown>>({
  title,
  subtitle,
  primaryAction,
  secondaryAction,
  metrics,
  chart,
  rows,
  columns,
  tableTitle,
  sidePanelTitle = 'Workflow',
  sidePanelItems = ['Validate imported data', 'Link source references', 'Review rule-based insights'],
  banner
}: ModulePageProps<T>) {
  return (
    <AppFrame>
      <PageHeader
        title={title}
        subtitle={subtitle}
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
      />
      <Grid container spacing={3}>
        {banner && (
          <Grid item xs={12}>
            {banner}
          </Grid>
        )}
        {metrics.map((metric) => (
          <Grid item xs={12} sm={6} lg={3} key={metric.label}>
            <MetricCard {...metric} />
          </Grid>
        ))}
        {chart && (
          <Grid item xs={12} lg={8}>
            <ChartCard {...chart} />
          </Grid>
        )}
        <Grid item xs={12} lg={chart ? 4 : 12}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                {sidePanelTitle}
              </Typography>
              <Stack spacing={1.5}>
                {sidePanelItems.map((item) => (
                  <Box
                    key={item}
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      bgcolor: 'action.hover',
                      color: 'text.secondary',
                      fontSize: 14
                    }}
                  >
                    {item}
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12}>
          <DataTable title={tableTitle} rows={rows} columns={columns} />
        </Grid>
      </Grid>
    </AppFrame>
  );
}

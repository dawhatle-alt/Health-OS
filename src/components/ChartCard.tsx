'use client';

import { Card, CardContent, Stack, Typography, useTheme } from '@mui/material';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

type ChartCardProps = {
  title: string;
  subtitle?: string;
  data: Record<string, string | number | null>[];
  dataKey: string;
  secondaryKey?: string;
  type?: 'line' | 'area' | 'bar';
  height?: number;
};

export function ChartCard({
  title,
  subtitle,
  data,
  dataKey,
  secondaryKey,
  type = 'line',
  height = 290
}: ChartCardProps) {
  const theme = useTheme();
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;
  const gridColor = theme.palette.divider;

  const commonAxes = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
      <XAxis dataKey="date" tick={{ fill: theme.palette.text.secondary, fontSize: 12 }} tickLine={false} />
      <YAxis tick={{ fill: theme.palette.text.secondary, fontSize: 12 }} tickLine={false} axisLine={false} />
      <Tooltip
        contentStyle={{
          borderRadius: 8,
          border: `1px solid ${theme.palette.divider}`,
          background: theme.palette.background.paper,
          color: theme.palette.text.primary
        }}
      />
    </>
  );

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack spacing={0.5} sx={{ mb: 2 }}>
          <Typography variant="h6">{title}</Typography>
          {subtitle && (
            <Typography variant="body2" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </Stack>
        <ResponsiveContainer width="100%" height={height}>
          {type === 'area' ? (
            <AreaChart data={data}>
              <defs>
                <linearGradient id={`${dataKey}-fill`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="5%" stopColor={primary} stopOpacity={0.34} />
                  <stop offset="95%" stopColor={primary} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              {commonAxes}
              <Area dataKey={dataKey} stroke={primary} fill={`url(#${dataKey}-fill)`} strokeWidth={3} />
              {secondaryKey && <Area dataKey={secondaryKey} stroke={secondary} fill="transparent" strokeWidth={2} />}
            </AreaChart>
          ) : type === 'bar' ? (
            <BarChart data={data}>
              {commonAxes}
              <Bar dataKey={dataKey} fill={primary} radius={[6, 6, 0, 0]} />
              {secondaryKey && <Bar dataKey={secondaryKey} fill={secondary} radius={[6, 6, 0, 0]} />}
            </BarChart>
          ) : (
            <LineChart data={data}>
              {commonAxes}
              <Line dataKey={dataKey} stroke={primary} strokeWidth={3} dot={false} type="monotone" />
              {secondaryKey && (
                <Line dataKey={secondaryKey} stroke={secondary} strokeWidth={2.5} dot={false} type="monotone" />
              )}
            </LineChart>
          )}
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

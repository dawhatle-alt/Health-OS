'use client';

import { Box, Card, CardContent, Stack, Typography, useTheme } from '@mui/material';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

type MetricCardProps = {
  label: string;
  value: string;
  detail: string;
  trend?: number;
  tone?: 'primary' | 'success' | 'warning' | 'error' | 'secondary';
};

export function MetricCard({ label, value, detail, trend = 0, tone = 'primary' }: MetricCardProps) {
  const theme = useTheme();
  const color = theme.palette[tone].main;
  const TrendIcon = trend > 0 ? ArrowUpRight : trend < 0 ? ArrowDownRight : Minus;

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack spacing={2}>
          <Stack direction="row" justifyContent="space-between" spacing={2} alignItems="flex-start">
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                {label}
              </Typography>
              <Typography variant="h5" sx={{ mt: 0.75 }}>
                {value}
              </Typography>
            </Box>
            <Box
              sx={{
                width: 40,
                height: 40,
                display: 'grid',
                placeItems: 'center',
                borderRadius: 2,
                color,
                bgcolor: `${color}1f`
              }}
            >
              <TrendIcon size={21} />
            </Box>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {detail}
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}

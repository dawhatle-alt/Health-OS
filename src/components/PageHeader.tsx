'use client';

import { Box, Button, Stack, Typography } from '@mui/material';
import { Plus, UploadCloud } from 'lucide-react';

type PageHeaderProps = {
  title: string;
  subtitle: string;
  primaryAction?: string;
  secondaryAction?: string;
};

export function PageHeader({ title, subtitle, primaryAction, secondaryAction }: PageHeaderProps) {
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      spacing={2}
      alignItems={{ xs: 'flex-start', md: 'center' }}
      justifyContent="space-between"
      sx={{ mb: 3 }}
    >
      <Box>
        <Typography variant="h4">{title}</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75, maxWidth: 820 }}>
          {subtitle}
        </Typography>
      </Box>
      <Stack direction="row" spacing={1}>
        {secondaryAction && (
          <Button variant="outlined" startIcon={<UploadCloud size={18} />}>
            {secondaryAction}
          </Button>
        )}
        {primaryAction && (
          <Button variant="contained" startIcon={<Plus size={18} />}>
            {primaryAction}
          </Button>
        )}
      </Stack>
    </Stack>
  );
}

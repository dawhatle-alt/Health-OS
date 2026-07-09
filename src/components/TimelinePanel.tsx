'use client';

import { Card, CardContent, Stack, Typography } from '@mui/material';
import { CalendarClock } from 'lucide-react';
import type { HealthEvent } from '@/lib/types';

export function TimelinePanel({ events }: { events: HealthEvent[] }) {
  return (
    <Card>
      <CardContent>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Health Timeline
        </Typography>
        <Stack spacing={2}>
          {events.map((event) => (
            <Stack key={event.id} direction="row" spacing={1.5}>
              <CalendarClock size={19} />
              <Stack spacing={0.25}>
                <Typography variant="subtitle2">{event.title}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {event.eventAt} · {event.type}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {event.description}
                </Typography>
              </Stack>
            </Stack>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}

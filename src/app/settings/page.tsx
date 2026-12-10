'use client';

import { Card, CardContent, Grid, Stack, Switch, TextField, Typography } from '@mui/material';
import { AppFrame } from '@/components/AppFrame';
import { PageHeader } from '@/components/PageHeader';

export default function SettingsPage() {
  return (
    <AppFrame>
      <PageHeader
        title="Settings"
        subtitle="Privacy-first configuration for auth, database, storage, integrations, and Oura credentials."
        primaryAction="Save settings"
      />
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Security
              </Typography>
              <Stack spacing={2}>
                <TextField label="Database URL" value="DATABASE_URL from environment" fullWidth />
                <TextField label="Supabase URL" value="Optional Supabase project URL" fullWidth />
                <TextField label="Token encryption key" value="Server-side only" fullWidth />
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography>Require Google sign-in (ALLOWED_EMAILS)</Typography>
                  <Switch checked />
                </Stack>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography>Hide integration tokens from frontend</Typography>
                  <Switch checked />
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Oura integration
              </Typography>
              <Stack spacing={2}>
                <TextField label="Oura client ID" value="OURA_CLIENT_ID" fullWidth />
                <TextField label="Oura client secret" value="Stored in server env" fullWidth />
                <TextField label="Personal access token" value="Encrypt before persistence" fullWidth />
                <Typography color="text.secondary">
                  Add credentials to `.env.local`. API routes should read tokens server-side, decrypt them, sync raw payloads, then normalize into daily metrics.
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </AppFrame>
  );
}

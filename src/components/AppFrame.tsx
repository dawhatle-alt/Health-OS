'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import {
  Avatar,
  Box,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import {
  Activity,
  CalendarClock,
  Dumbbell,
  FileText,
  FlaskConical,
  Gauge,
  HeartPulse,
  Home,
  Import,
  LogOut,
  Menu,
  Moon,
  Pill,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Tablets,
  UploadCloud,
  X
} from 'lucide-react';
import { useColorMode } from '@/app/providers';

const drawerWidth = 276;

const navItems = [
  { label: 'Dashboard', href: '/dashboard', icon: Home },
  { label: 'Oura', href: '/oura', icon: Activity },
  { label: 'Labs', href: '/labs', icon: FlaskConical },
  { label: 'Vitals', href: '/vitals', icon: HeartPulse },
  { label: 'Medications', href: '/medications', icon: Pill },
  { label: 'Supplements', href: '/supplements', icon: Tablets },
  { label: 'Workouts', href: '/workouts', icon: Dumbbell },
  { label: 'Documents', href: '/documents', icon: FileText },
  { label: 'Timeline', href: '/timeline', icon: CalendarClock },
  { label: 'Insights', href: '/insights', icon: Sparkles },
  { label: 'Imports', href: '/imports', icon: Import },
  { label: 'Settings', href: '/settings', icon: Settings }
];

function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const theme = useTheme();
  const { data: session } = useSession();
  const userName = session?.user?.name ?? session?.user?.email ?? 'Signed in';
  const userEmail = session?.user?.email ?? '';

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Stack spacing={2} sx={{ p: 3 }}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              color: 'white',
              bgcolor: 'primary.main'
            }}
          >
            <Gauge size={23} />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ lineHeight: 1 }}>
              Health OS
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Private source of truth
            </Typography>
          </Box>
        </Stack>
      </Stack>
      <List sx={{ px: 2, flex: 1 }}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <ListItemButton
              key={item.href}
              component={Link}
              href={item.href}
              onClick={onClose}
              selected={active}
              sx={{
                minHeight: 44,
                mb: 0.5,
                borderRadius: 2,
                color: active ? 'primary.main' : 'text.secondary',
                '&.Mui-selected': {
                  bgcolor:
                    theme.palette.mode === 'light'
                      ? 'rgba(91, 110, 225, 0.12)'
                      : 'rgba(91, 110, 225, 0.22)'
                }
              }}
            >
              <ListItemIcon sx={{ color: 'inherit', minWidth: 38 }}>
                <Icon size={19} />
              </ListItemIcon>
              <ListItemText primary={item.label} primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          );
        })}
      </List>
      <Divider />
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ p: 2.5 }}>
        <Avatar src={session?.user?.image ?? undefined} sx={{ bgcolor: 'secondary.main' }}>
          {userName.charAt(0).toUpperCase()}
        </Avatar>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle2" noWrap>
            {userName}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">
            {userEmail}
          </Typography>
        </Box>
        <Tooltip title="Sign out">
          <IconButton aria-label="Sign out" onClick={() => void signOut({ callbackUrl: '/signin' })}>
            <LogOut size={19} />
          </IconButton>
        </Tooltip>
      </Stack>
    </Box>
  );
}

export function AppFrame({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('lg'));
  const { mode, toggleMode } = useColorMode();

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Drawer
        variant={isDesktop ? 'permanent' : 'temporary'}
        open={isDesktop || mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            borderRight: 0,
            bgcolor: 'background.paper'
          }
        }}
      >
        {!isDesktop && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 1, pr: 1 }}>
            <IconButton onClick={() => setMobileOpen(false)} aria-label="Close navigation">
              <X size={20} />
            </IconButton>
          </Box>
        )}
        <Sidebar onClose={() => setMobileOpen(false)} />
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack
          direction="row"
          alignItems="center"
          spacing={2}
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 10,
            px: { xs: 2, md: 4 },
            py: 2,
            bgcolor: 'background.default',
            borderBottom: '1px solid',
            borderColor: 'divider'
          }}
        >
          {!isDesktop && (
            <IconButton onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu size={21} />
            </IconButton>
          )}
          <TextField
            fullWidth
            size="small"
            placeholder="Search labs, vitals, documents, medications..."
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={18} />
                </InputAdornment>
              )
            }}
            sx={{ maxWidth: 720 }}
          />
          <Tooltip title={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
            <IconButton onClick={toggleMode} aria-label="Toggle theme">
              {mode === 'light' ? <Moon size={20} /> : <Sun size={20} />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Secure uploads">
            <IconButton aria-label="Secure uploads">
              <UploadCloud size={20} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Privacy first">
            <IconButton aria-label="Privacy first">
              <ShieldCheck size={20} />
            </IconButton>
          </Tooltip>
        </Stack>
        <Box component="main" sx={{ px: { xs: 2, md: 4 }, py: { xs: 2, md: 4 } }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}

'use client';

import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { SessionProvider } from 'next-auth/react';

type ColorModeContextValue = {
  mode: 'light' | 'dark';
  toggleMode: () => void;
};

const ColorModeContext = createContext<ColorModeContextValue>({
  mode: 'light',
  toggleMode: () => undefined
});

export const useColorMode = () => useContext(ColorModeContext);

let preference: 'light' | 'dark' | undefined;

function getMode(): 'light' | 'dark' {
  if (preference) return preference;
  try {
    const saved = localStorage.getItem('health-os:theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* storage unavailable */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' as const : 'light' as const;
}

function subscribe(update: () => void) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  window.addEventListener('health-theme', update);
  media.addEventListener('change', update);
  return () => {
    window.removeEventListener('health-theme', update);
    media.removeEventListener('change', update);
  };
}

function toggleMode() {
  preference = getMode() === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('health-os:theme', preference); } catch { /* session only */ }
  window.dispatchEvent(new Event('health-theme'));
}

export function Providers({ children }: { children: React.ReactNode }) {
  const mode = useSyncExternalStore(subscribe, getMode, () => 'light' as const);

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: '#08796f'
          },
          secondary: {
            main: '#268a87'
          },
          success: {
            main: '#2e9d68'
          },
          warning: {
            main: '#f59e0b'
          },
          error: {
            main: '#dc4c64'
          },
          background: {
            default: mode === 'light' ? '#f2f6f5' : '#0a191b',
            paper: mode === 'light' ? '#ffffff' : '#112529'
          },
          text: {
            primary: mode === 'light' ? '#132e33' : '#f8fafc',
            secondary: mode === 'light' ? '#697386' : '#b8c2d6'
          }
        },
        shape: {
          borderRadius: 16
        },
        typography: {
          fontFamily:
            'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          h4: { fontWeight: 700, letterSpacing: 0 },
          h5: { fontWeight: 700, letterSpacing: 0 },
          h6: { fontWeight: 700, letterSpacing: 0 },
          button: { textTransform: 'none', fontWeight: 700 }
        },
        components: {
          MuiCard: {
            styleOverrides: {
              root: {
                borderRadius: 16,
                boxShadow:
                  mode === 'light'
                    ? '0 8px 26px rgba(31, 41, 55, 0.08)'
                    : '0 10px 30px rgba(0, 0, 0, 0.24)'
              }
            }
          },
          MuiButton: {
            styleOverrides: {
              root: {
                borderRadius: 16
              }
            }
          }
        }
      }),
    [mode]
  );

  const value = useMemo(
    () => ({
      mode,
      toggleMode
    }),
    [mode]
  );

  return (
    <SessionProvider>
      <ColorModeContext.Provider value={value}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          {children}
        </ThemeProvider>
      </ColorModeContext.Provider>
    </SessionProvider>
  );
}

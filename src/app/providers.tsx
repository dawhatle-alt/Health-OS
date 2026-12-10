'use client';

import { createContext, useContext, useMemo, useState } from 'react';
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

export function Providers({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<'light' | 'dark'>('light');

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: '#5b6ee1'
          },
          secondary: {
            main: '#00a6a6'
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
            default: mode === 'light' ? '#f5f6fa' : '#111827',
            paper: mode === 'light' ? '#ffffff' : '#182235'
          },
          text: {
            primary: mode === 'light' ? '#1f2937' : '#f8fafc',
            secondary: mode === 'light' ? '#697386' : '#b8c2d6'
          }
        },
        shape: {
          borderRadius: 8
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
                borderRadius: 8,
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
                borderRadius: 8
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
      toggleMode: () => setMode((current) => (current === 'light' ? 'dark' : 'light'))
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

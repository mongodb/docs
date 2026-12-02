import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VIA_COLOR_SCHEME_ATTRIBUTE, VIA_COLOR_SCHEME_STORAGE_KEY, ViaProvider } from '@via-ds/components/provider';
import { DarkModeToggle } from '@/mdx-components/ActionBar/DarkModeToggle';
import { theme } from '@/styles/theme';
import { setMatchMedia } from '@/tests/utils';
import { followSystemColorScheme } from '@/utils/color-scheme';
import { reportAnalytics } from '@/utils/report-analytics';

jest.mock('@/utils/report-analytics', () => ({
  reportAnalytics: jest.fn(),
}));

// Mimics ViaColorSchemeScript, which resolves the stored scheme or the OS preference before paint.
const renderToggle = (stored: 'light' | 'dark' | null, systemDark: boolean) => {
  if (stored) window.localStorage.setItem(VIA_COLOR_SCHEME_STORAGE_KEY, stored);
  setMatchMedia(...(systemDark ? [theme.colorPreference.dark] : []));
  document.documentElement.setAttribute(VIA_COLOR_SCHEME_ATTRIBUTE, stored ?? (systemDark ? 'dark' : 'light'));
  render(
    <ViaProvider>
      <DarkModeToggle />
    </ViaProvider>,
  );
};

const storedScheme = () => window.localStorage.getItem(VIA_COLOR_SCHEME_STORAGE_KEY);
const htmlScheme = () => document.documentElement.getAttribute(VIA_COLOR_SCHEME_ATTRIBUTE);

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute(VIA_COLOR_SCHEME_ATTRIBUTE);
});

describe('DarkModeToggle', () => {
  it.each([
    ['light', false, 'Switch to dark theme', 'dark', 'Follow system theme (light)'],
    ['dark', true, 'Switch to light theme', 'light', 'Follow system theme (dark)'],
  ])(
    'overrides a %s system theme with its opposite',
    async (_, systemDark, initialLabel, expectedScheme, expectedLabel) => {
      renderToggle(null, systemDark);

      await userEvent.click(await screen.findByRole('button', { name: initialLabel }));

      expect(storedScheme()).toBe(expectedScheme);
      expect(htmlScheme()).toBe(expectedScheme);
      expect(await screen.findByRole('button', { name: expectedLabel })).toBeInTheDocument();
    },
  );

  it('returns to the system theme from an override', async () => {
    renderToggle('dark', false);

    await userEvent.click(await screen.findByRole('button', { name: 'Follow system theme (light)' }));

    expect(storedScheme()).toBeNull();
    expect(htmlScheme()).toBe('light');
    expect(await screen.findByRole('button', { name: 'Switch to dark theme' })).toBeInTheDocument();
  });

  it('treats a stored scheme that matches the system as following it', async () => {
    renderToggle('light', false);

    await userEvent.click(await screen.findByRole('button', { name: 'Switch to dark theme' }));

    expect(storedScheme()).toBe('dark');
  });

  it.each([
    [null, false, 'Switch to dark theme', 'dark-theme'],
    [null, true, 'Switch to light theme', 'light-theme'],
    ['dark', false, 'Follow system theme (light)', 'system'],
  ] as const)('reports the next theme (stored %s, system dark %s)', async (stored, systemDark, name, label) => {
    renderToggle(stored, systemDark);

    await userEvent.click(await screen.findByRole('button', { name }));

    expect(reportAnalytics).toHaveBeenLastCalledWith('Click', expect.objectContaining({ label }));
  });

  describe('when the OS preference changes', () => {
    let cleanup = () => {};
    afterEach(() => cleanup());

    const changeOsToDark = () => {
      let onChange = () => {};
      let matches = false;
      window.matchMedia = (media: string) =>
        ({
          get matches() {
            return matches;
          },
          media,
          addEventListener: (_: string, cb: () => void) => (onChange = cb),
          removeEventListener: () => {},
          addListener: () => {},
          removeListener: () => {},
        } as unknown as MediaQueryList);
      return () => {
        matches = true;
        onChange();
      };
    };

    it('follows it when no scheme is stored', () => {
      const flip = changeOsToDark();
      document.documentElement.setAttribute(VIA_COLOR_SCHEME_ATTRIBUTE, 'light');
      cleanup = followSystemColorScheme();

      flip();

      expect(htmlScheme()).toBe('dark');
    });

    it('keeps an explicit choice', () => {
      const flip = changeOsToDark();
      window.localStorage.setItem(VIA_COLOR_SCHEME_STORAGE_KEY, 'light');
      document.documentElement.setAttribute(VIA_COLOR_SCHEME_ATTRIBUTE, 'light');
      cleanup = followSystemColorScheme();

      flip();

      expect(htmlScheme()).toBe('light');
    });
  });
});

import { VIA_COLOR_SCHEME_ATTRIBUTE, VIA_COLOR_SCHEME_STORAGE_KEY } from '@via-ds/components/provider';
import { ColorScheme } from '@via-ds/components/types';
import { theme } from '@/styles/theme';

const hasStoredScheme = (): boolean => {
  try {
    const stored = window.localStorage.getItem(VIA_COLOR_SCHEME_STORAGE_KEY);
    return stored === ColorScheme.Light || stored === ColorScheme.Dark;
  } catch {
    return false;
  }
};

const systemScheme = (): ColorScheme =>
  window.matchMedia(theme.colorPreference.dark).matches ? ColorScheme.Dark : ColorScheme.Light;

const applyScheme = (scheme: ColorScheme) => {
  const root = document.documentElement;
  root.style.colorScheme = scheme;
  root.setAttribute(VIA_COLOR_SCHEME_ATTRIBUTE, scheme);
};

/** Persists an explicit scheme, or `null` to follow the OS preference. */
export const setColorScheme = (scheme: ColorScheme | null) => {
  try {
    if (scheme) window.localStorage.setItem(VIA_COLOR_SCHEME_STORAGE_KEY, scheme);
    else window.localStorage.removeItem(VIA_COLOR_SCHEME_STORAGE_KEY);
  } catch {}
  applyScheme(scheme ?? systemScheme());
};

/** ViaColorSchemeScript resolves the OS preference only once; this follows later changes. Returns a cleanup. */
export const followSystemColorScheme = () => {
  const mql = window.matchMedia(theme.colorPreference.dark);
  const onChange = () => {
    if (!hasStoredScheme()) applyScheme(systemScheme());
  };
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
};

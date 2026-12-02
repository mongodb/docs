'use client';

import { Button, ButtonVariant } from '@via-ds/components/button';
import { Tooltip, TooltipRoot, TooltipTrigger } from '@via-ds/components/tooltip';
import { useColorScheme } from '@via-ds/components/provider';
import { Align, ColorScheme, Side } from '@via-ds/components/types';
import Moon from '@via-ds/icons/Moon';
import Sun from '@via-ds/icons/Sun';
import { setColorScheme } from '@/utils/color-scheme';
import useMedia from '@/hooks/use-media';
import { getTranslator } from '@/internationalization/get-translator';
import { theme } from '@/styles/theme';
import { reportAnalytics } from '@/utils/report-analytics';
import { currentScrollPosition } from '@/utils/current-scroll-position';

const DarkModeToggle = () => {
  const { t } = getTranslator();
  const isDarkMode = useColorScheme().colorScheme === ColorScheme.Dark;
  const systemDark = useMedia(theme.colorPreference.dark);
  const overridingSystem = isDarkMode !== systemDark;
  const followSystemKey = systemDark ? 'actions.follow_system_theme_dark' : 'actions.follow_system_theme_light';
  const switchThemeKey = isDarkMode ? 'actions.switch_to_light_theme' : 'actions.switch_to_dark_theme';
  const label = t(overridingSystem ? followSystemKey : switchThemeKey);

  const toggle = () => {
    const next: ColorScheme | null = overridingSystem ? null : systemDark ? ColorScheme.Light : ColorScheme.Dark;
    reportAnalytics('Click', {
      position: 'secondary nav',
      position_context: 'dark mode menu',
      label: next ? `${next}-theme` : 'system',
      scroll_position: currentScrollPosition(),
      tagbook: 'true',
    });
    setColorScheme(next);
  };

  return (
    <TooltipRoot side={Side.Bottom} align={Align.End}>
      <TooltipTrigger>
        <Button variant={ButtonVariant.Tertiary} aria-label={label} onPress={toggle}>
          {isDarkMode ? <Moon /> : <Sun />}
        </Button>
      </TooltipTrigger>
      <Tooltip>{label}</Tooltip>
    </TooltipRoot>
  );
};

export { DarkModeToggle };

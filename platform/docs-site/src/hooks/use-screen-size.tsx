import useMedia from './use-media';

// Mirror $screenSize-* in global-theme.scss; update both together.
const UP_TO_SMALL = 'only screen and (max-width: 480px)';
const UP_TO_MEDIUM = 'only screen and (max-width: 767px)';
const UP_TO_LARGE = 'only screen and (max-width: 1024px)';
const TABLET = 'only screen and (min-width: 481px) and (max-width: 1024px)';

export default function useScreenSize() {
  const isMobile = useMedia(UP_TO_SMALL);
  const isTabletOrMobile = useMedia(UP_TO_LARGE);
  const isMedium = useMedia(UP_TO_MEDIUM);
  const isTablet = useMedia(TABLET);

  const screen = {
    isMobile,
    isTabletOrMobile,
    isTablet,
    isMedium,
  };
  return screen;
}

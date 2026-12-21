'use client';

import { Tabs as LeafyTabs, Tab as LeafyTab } from '@leafygreen-ui/tabs';
import { Body } from '@leafygreen-ui/typography';
import { useRouter } from 'next/navigation';
import { css, cx } from '@leafygreen-ui/emotion';
import { theme } from '@/styles/theme';
import { isOfflineBuild } from '@/utils/isOfflineBuild';
import useScreenSize from '@/hooks/use-screen-size';
import Icon from '@leafygreen-ui/icon';
import { palette } from '@leafygreen-ui/palette';
import { useTranslator } from '@/internationalization/use-translator';

const NAV_TABS = [
  { labelKey: 'products.database', path: '/docs' },
  { labelKey: 'products.atlas_agent_engine', path: '/docs/agentengine' },
  { labelKey: 'products.voyage_ai_models', path: '/docs/voyageai' }
] as const;

const containerStyling = css`
  display: flex;
  align-items: center;
  gap: ${theme.size.medium};
`;

const labelStyling = css`
  margin-left: 20px;
  padding-top: 5px;
`;

const productTabsStyling = css`
  flex-shrink: 0;
  align-self: flex-end;
  margin-bottom: 0;

  // Hide the empty tab panel area — tabs are navigation only
  > div:last-of-type {
    display: none;
  }

  // Remove the default bottom border on the tab list so it sits flush
  // with the action bar's own bottom border
  > div:first-of-type {
    border-bottom: none;
    margin-bottom: 0;
    padding-bottom: 0;
  }

  button[role='tab'] {
    font-size: ${theme.fontSize.small};
    padding-bottom: ${theme.size.small};
  }
`;

const mobileListStyling = css`
  display: flex;
  margin-left: 15px;
  margin-top: 10px;
  flex-direction: column;
  padding: ${theme.size.small} 0;
`;

const mobileTitleStyling = css`
  margin-left: 5px;
`;

const mobileItemStyling = css`
  p {
    font-size: ${theme.fontSize.small};
  }
  display: flex;
  align-items: center;
  gap: ${theme.size.small};
  cursor: pointer;
  padding: 2px 0;
`;

const mobileDividerStyling = css`
  border: unset;
  border-bottom: 1px solid var(--sidenav-border-bottom-color);
  margin: 6px 5px;
  width: 90%;
`;

export const ProductTabs = ({ slug }: { slug: string }) => {
  const router = useRouter();
  const { t } = useTranslator();
  const { isTabletOrMobile } = useScreenSize();

  const activeIndex =
    slug?.startsWith('docs/agentengine') || slug?.startsWith('/docs/agentengine')
      ? 1
      : slug?.startsWith('docs/voyageai') || slug?.startsWith('/docs/voyageai')
        ? 2
        : 0;

  if (isOfflineBuild) return (
    <Body className={cx(mobileTitleStyling)}>{t('actions.documentation')}</Body>
  );

  if (isTabletOrMobile) {
    return (
      <div className={cx(mobileListStyling)}>
        <Body className={cx(mobileTitleStyling)}>{t('actions.documentation')}</Body>
        <hr className={cx(mobileDividerStyling)} />
        {NAV_TABS.map(({ labelKey, path }, index) => {
          const isActive = index === activeIndex;
          return (
            <div key={path}>
              <div className={cx(mobileItemStyling)} onClick={() => router.push(path)}>
                {isActive ? (
                  <Icon glyph="Checkmark" color={palette.blue.base} />
                ) : (
                  <div style={{ width: 16 }} />
                )}
                <Body weight={isActive ? 'semiBold' : 'regular'}>
                  {t(labelKey)}
                </Body>
              </div>
              {index < NAV_TABS.length - 1 && <hr className={cx(mobileDividerStyling)} />}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className={cx(containerStyling)}>
      <Body className={cx(labelStyling)}>{t('actions.documentation')}</Body>
      <LeafyTabs
        className={cx(productTabsStyling)}
        selected={activeIndex}
        setSelected={(index) => router.push(NAV_TABS[index].path)}
        aria-label={t('actions.product_navigation')}
      >
        {NAV_TABS.map(({ labelKey }) => (
          <LeafyTab key={labelKey} name={t(labelKey)} />
        ))}
      </LeafyTabs>
    </div>
  );
};

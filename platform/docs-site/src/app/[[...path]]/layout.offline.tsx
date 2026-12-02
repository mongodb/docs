import { EmotionCacheProvider } from '@/app/emotion';
import { ViaProviderWrapper } from '@/app/via-provider';
import { ViaColorSchemeScript } from '@via-ds/components/provider';
import { CookiesProvider } from '@/context/cookies-context';

import mdxLayoutStyles from './layout.module.scss';

export default function LayoutOffline({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ViaColorSchemeScript />
      <div className={mdxLayoutStyles.layout}>
        <CookiesProvider cookies={{}}>
          <EmotionCacheProvider>
            <ViaProviderWrapper>{children}</ViaProviderWrapper>
          </EmotionCacheProvider>
        </CookiesProvider>
      </div>
    </>
  );
}

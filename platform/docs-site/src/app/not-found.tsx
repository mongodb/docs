'use client';

import { ErrorPage } from '@/templates/error-template';
import { ViaColorSchemeScript } from '@via-ds/components/provider';
import { ViaProviderWrapper } from '@/app/via-provider';
import { getBasePath } from '@/utils/base-path';
import { NotFoundBody } from './NotFoundBody';
import styles from './not-found.module.scss';

/**
 * A root not-found page renders under app/layout.tsx alone — [[...path]]/layout.tsx
 * is skipped — so mount its providers here.
 */
export default function NotFound() {
  return (
    <>
      <ViaColorSchemeScript />
      <ViaProviderWrapper>
        <ErrorPage
          imageSrc={`${getBasePath()}/404.png`}
          imageAlt="Page not found"
          title="Sorry, we can't find that page."
          imageStyle={styles.centeredImage}
          showContactSupport={false}
        >
          <NotFoundBody />
        </ErrorPage>
      </ViaProviderWrapper>
    </>
  );
}

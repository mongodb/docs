'use client';

import type { ReactNode } from 'react';
import { clsx } from 'clsx';
import styles from './right-column.module.scss';

const RightColumn = ({
  hasDismissibleSkillsCard,
  children,
  className,
}: {
  hasDismissibleSkillsCard: boolean;
  children: ReactNode;
  className?: string;
}) => {
  return (
    <div className={clsx(className, styles.rightColumn, hasDismissibleSkillsCard && styles.hasDismissibleSkillsCard)}>
      <div className={styles.stickyContainer}>{children}</div>
    </div>
  );
};

export { RightColumn };

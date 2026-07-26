import type { ReactNode } from 'react';
import styles from './Badge.module.css';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'gray';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
}

// A small colored pill — reused everywhere: order status, stock
// level, plan tier, verification state. One component, six looks,
// zero duplication across pages.
export function Badge({ variant = 'gray', children }: BadgeProps) {
  return <span className={`${styles.badge} ${styles[variant]}`}>{children}</span>;
}
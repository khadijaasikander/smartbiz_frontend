import styles from './Skeleton.module.css';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string;
  className?: string;
}

/**
 * A single pulsing placeholder block. Compose these into page-shaped
 * skeletons (stat cards, table rows, etc.) rather than building a
 * bespoke pixel-perfect skeleton per page — much less code to
 * maintain, and the shimmer effect alone communicates "loading"
 * clearly regardless of exact shape.
 */
export function Skeleton({ width = '100%', height = '1rem', borderRadius = '6px', className }: SkeletonProps) {
  return (
    <div
      className={`${styles.skeleton} ${className ?? ''}`}
      style={{ width, height, borderRadius }}
    />
  );
}

export function SkeletonStatCard() {
  return (
    <div className={styles.statCard}>
      <Skeleton width={36} height={36} borderRadius="50%" />
      <Skeleton width="60%" height="1.5rem" className={styles.spacedTop} />
      <Skeleton width="80%" height="0.85rem" className={styles.spacedTopSmall} />
    </div>
  );
}

export function SkeletonTableRow({ columns = 4 }: { columns?: number }) {
  return (
    <div className={styles.tableRow}>
      {Array.from({ length: columns }).map((_, i) => (
        <Skeleton key={i} height="1rem" />
      ))}
    </div>
  );
}

export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div className={styles.card}>
      <Skeleton width="40%" height="1.1rem" className={styles.spacedBottom} />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} height="1rem" className={styles.rowSpacing} />
      ))}
    </div>
  );
}
import { useState, useEffect, useCallback } from 'react';
import { Package, ShoppingBag, AlertTriangle, TrendingUp, DollarSign } from 'lucide-react';
import { api } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import type { DashboardStats, OrderStatus } from '../../types';
import styles from './Dashboard.module.css';
import { SkeletonStatCard, SkeletonCard } from '../../components/ui/Skeleton';

const STATUS_BADGE_VARIANT: Record<OrderStatus, 'gray' | 'success' | 'danger'> = {
  pending: 'gray',
  completed: 'success',
  cancelled: 'danger',
};

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { data } = await api.get<DashboardStats>('/dashboard/stats/');
      setStats(data);
    } catch {
      setLoadError('Could not load dashboard data. Please try refreshing the page.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Dashboard</h1>
        <div className={styles.statGrid}>
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
        </div>
        <div className={styles.contentGrid}>
          <SkeletonCard rows={4} />
          <SkeletonCard rows={4} />
        </div>
        <SkeletonCard rows={3} />
      </div>
    );
  }

  if (loadError || !stats) {
    return <div className={styles.page}>{loadError ?? 'Something went wrong.'}</div>;
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Dashboard</h1>

      <div className={styles.statGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <ShoppingBag size={20} />
          </div>
          <div className={styles.statValue}>{stats.ordersTodayCount}</div>
          <div className={styles.statLabel}>Orders Today</div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <AlertTriangle size={20} />
          </div>
          <div className={styles.statValue}>{stats.lowStockProducts.length}</div>
          <div className={styles.statLabel}>Low Stock Items</div>
        </div>

        {stats.financial ? (
          <div className={styles.statCard}>
            <div className={styles.statIcon}>
              <DollarSign size={20} />
            </div>
            <div className={styles.statValue}>PKR {stats.financial.expensesThisMonth}</div>
            <div className={styles.statLabel}>Expenses This Month</div>
          </div>
        ) : (
          <div className={`${styles.statCard} ${styles.statCardMuted}`}>
            <div className={styles.statIcon}>
              <DollarSign size={20} />
            </div>
            <div className={styles.statValue}>—</div>
            <div className={styles.statLabel}>Revenue (Coming Soon)</div>
          </div>
        )}
      </div>

      <div className={styles.contentGrid}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <TrendingUp size={16} />
            <span>Top Products</span>
            <span className={styles.cardHeaderHint}>Last 30 days</span>
          </div>
          {stats.topProducts.length === 0 ? (
            <div className={styles.emptyState}>No sales data yet.</div>
          ) : (
            <ul className={styles.list}>
              {stats.topProducts.map((p) => (
                <li key={p.productId} className={styles.listRow}>
                  <span>{p.productName}</span>
                  <span className={styles.listValue}>{p.quantitySold} sold</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <ShoppingBag size={16} />
            <span>Recent Orders</span>
          </div>
          {stats.recentOrders.length === 0 ? (
            <div className={styles.emptyState}>No orders yet.</div>
          ) : (
            <ul className={styles.list}>
              {stats.recentOrders.map((o) => (
                <li key={o.id} className={styles.listRow}>
                  <span>{o.orderNumber}</span>
                  <span className={styles.listRight}>
                    <span>PKR {o.totalComputed}</span>
                    <Badge variant={STATUS_BADGE_VARIANT[o.status]}>{o.status}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <Package size={16} />
          <span>Low Stock Alerts</span>
        </div>
        {stats.lowStockProducts.length === 0 ? (
          <div className={styles.emptyState}>No alerts. All products are well stocked.</div>
        ) : (
          <ul className={styles.list}>
            {stats.lowStockProducts.map((p) => (
              <li key={p.id} className={styles.listRow}>
                <span>{p.name}</span>
                <span className={styles.listValue}>{p.currentStockCached} left</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
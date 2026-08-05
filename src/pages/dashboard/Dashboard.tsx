import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Package, ShoppingBag, AlertTriangle, TrendingUp, TrendingDown, DollarSign, ArrowRight,
} from 'lucide-react';
import { api } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import type { DashboardStats, OrderStatus } from '../../types';
import styles from './Dashboard.module.css';
import { SkeletonStatCard, SkeletonCard } from '../../components/ui/Skeleton';

const STATUS_BADGE_VARIANT: Record<OrderStatus, 'gray' | 'success' | 'danger'> = {
  pending: 'gray',
  completed: 'success',
  cancelled: 'danger',
};

interface FinancialSummaryPreview {
  revenue: string;
  netProfit: string;
  orderCount: number;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Fetched independently from the main stats — a slower financial
  // aggregation should never hold up the rest of the Dashboard from
  // rendering. Only requested for owner/admin, matching the same
  // access boundary FinancialSummaryView enforces server-side.
  const [financialPreview, setFinancialPreview] = useState<FinancialSummaryPreview | null>(null);
  const [isLoadingFinancial, setIsLoadingFinancial] = useState(false);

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

  const loadFinancialPreview = useCallback(async () => {
    setIsLoadingFinancial(true);
    try {
      const { data } = await api.get<FinancialSummaryPreview>('/dashboard/financial-summary/?period=month');
      setFinancialPreview(data);
    } catch {
      // Non-fatal — the rest of the dashboard still works without
      // this card; it just doesn't render.
      setFinancialPreview(null);
    } finally {
      setIsLoadingFinancial(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    if (user?.role === 'owner' || user?.role === 'admin') {
      loadFinancialPreview();
    }
  }, [user, loadFinancialPreview]);

  const canViewFinancials = user?.role === 'owner' || user?.role === 'admin';
  const netIsPositive = financialPreview ? Number(financialPreview.netProfit) >= 0 : true;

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

      {canViewFinancials && (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <DollarSign size={16} />
            <span>Financial Summary</span>
            <span className={styles.cardHeaderHint}>This month</span>
          </div>

          {isLoadingFinancial && <div className={styles.emptyState}>Loading...</div>}

          {!isLoadingFinancial && !financialPreview && (
            <div className={styles.emptyState}>Could not load financial summary.</div>
          )}

          {!isLoadingFinancial && financialPreview && (
            <>
              <div className={styles.financialPreviewRow}>
                <div className={styles.financialPreviewStat}>
                  <span className={styles.financialPreviewLabel}>Revenue</span>
                  <span className={styles.financialPreviewValue}>PKR {financialPreview.revenue}</span>
                </div>
                <div className={styles.financialPreviewStat}>
                  <span className={styles.financialPreviewLabel}>Net Profit</span>
                  <span
                    className={`${styles.financialPreviewValue} ${
                      netIsPositive ? styles.profitPositive : styles.profitNegative
                    }`}
                  >
                    {netIsPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    PKR {financialPreview.netProfit}
                  </span>
                </div>
              </div>
              <Link to="/financial-summary" className={styles.financialViewLink}>
                View Full Summary <ArrowRight size={14} />
              </Link>
            </>
          )}
        </div>
      )}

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
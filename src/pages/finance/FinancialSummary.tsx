import { useState, useEffect, useCallback } from 'react';
import { DollarSign, TrendingUp, TrendingDown, Package, Receipt, ShoppingBag } from 'lucide-react';
import { api } from '../../services/api';
import styles from './FinancialSummary.module.css';
import { SkeletonStatCard } from '../../components/ui/Skeleton';

type Period = 'week' | 'month' | 'all_time';

interface FinancialSummaryData {
  period: Period;
  revenue: string;
  cogs: string;
  grossProfit: string;
  expenses: string;
  netProfit: string;
  orderCount: number;
}

const PERIOD_LABEL: Record<Period, string> = {
  week: 'This Week',
  month: 'This Month',
  all_time: 'All Time',
};

export default function FinancialSummary() {
  const [period, setPeriod] = useState<Period>('month');
  const [data, setData] = useState<FinancialSummaryData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async (selectedPeriod: Period) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { data } = await api.get<FinancialSummaryData>(
        `/dashboard/financial-summary/?period=${selectedPeriod}`
      );
      setData(data);
    } catch {
      setLoadError('Could not load financial summary. Please try refreshing the page.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(period);
  }, [loadData, period]);

  const netIsPositive = data ? Number(data.netProfit) >= 0 : true;

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <h1 className={styles.title}>Financial Summary</h1>
        <div className={styles.periodToggleGroup}>
          {(['week', 'month', 'all_time'] as Period[]).map((p) => (
            <button
              key={p}
              className={`${styles.periodToggleButton} ${period === p ? styles.periodToggleButtonActive : ''}`}
              onClick={() => setPeriod(p)}
            >
              {PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className={styles.statGrid}>
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
        </div>
      )}

      {!isLoading && loadError && <div className={styles.page}>{loadError}</div>}

      {!isLoading && data && (
        <>
          <div className={styles.statGrid}>
            <div className={styles.statCard}>
              <div className={styles.statIcon}>
                <DollarSign size={20} />
              </div>
              <div className={styles.statValue}>PKR {data.revenue}</div>
              <div className={styles.statLabel}>Revenue</div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statIcon}>
                <Package size={20} />
              </div>
              <div className={styles.statValue}>PKR {data.cogs}</div>
              <div className={styles.statLabel}>Cost of Goods Sold</div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statIcon}>
                <TrendingUp size={20} />
              </div>
              <div className={styles.statValue}>PKR {data.grossProfit}</div>
              <div className={styles.statLabel}>Gross Profit</div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statIcon}>
                <Receipt size={20} />
              </div>
              <div className={styles.statValue}>PKR {data.expenses}</div>
              <div className={styles.statLabel}>Expenses</div>
            </div>

            <div className={`${styles.statCard} ${styles.statCardHighlighted}`}>
              <div className={styles.statIcon}>
                {netIsPositive ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
              </div>
              <div className={`${styles.statValue} ${netIsPositive ? styles.positive : styles.negative}`}>
                PKR {data.netProfit}
              </div>
              <div className={styles.statLabel}>Net Profit</div>
            </div>
          </div>

          <div className={styles.summaryFootnote}>
            <ShoppingBag size={14} />
            Based on {data.orderCount} completed order{data.orderCount === 1 ? '' : 's'} —{' '}
            {PERIOD_LABEL[period].toLowerCase()}. Pending and cancelled orders are not counted as revenue.
          </div>
        </>
      )}
    </div>
  );
}
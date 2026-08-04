import { useState, useEffect, useCallback } from 'react';
import { CreditCard, Check } from 'lucide-react';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import type { CurrentPlanResponse, PlanTier } from '../../types';
import styles from './Billing.module.css';
import { SkeletonCard } from '../../components/ui/Skeleton';

const PLAN_LABELS: Record<PlanTier, string> = {
  free: 'Free',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

// Static reference pricing/features — matches core/plan_limits.py and
// the original project pricing table. Not fetched from the backend
// since it's fixed marketing copy, not per-business data.
const PLAN_TIERS: { tier: PlanTier; price: string; features: string[] }[] = [
  {
    tier: 'free',
    price: 'PKR 0',
    features: ['50 products', '100 orders/month', '3 employees', '5 AI insights/month', '2 team members'],
  },
  {
    tier: 'pro',
    price: 'PKR 2,999/mo',
    features: ['Unlimited products', 'Unlimited orders', '20 employees', '50 AI insights/month', '10 team members'],
  },
  {
    tier: 'enterprise',
    price: 'PKR 7,999/mo',
    features: ['Unlimited products', 'Unlimited orders', 'Unlimited employees', 'Unlimited AI insights', 'Unlimited team members'],
  },
];

function usageLabel(item: { used: number; limit: number | null }): string {
  return item.limit === null ? `${item.used} / Unlimited` : `${item.used} / ${item.limit}`;
}

function usagePercent(item: { used: number; limit: number | null }): number {
  if (item.limit === null || item.limit === 0) return 0;
  return Math.min((item.used / item.limit) * 100, 100);
}

export default function Billing() {
  const [data, setData] = useState<CurrentPlanResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadPlan = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { data } = await api.get<CurrentPlanResponse>('/billing/current-plan/');
      setData(data);
    } catch (err) {
      const axiosErr = err as AxiosError;
      if (axiosErr.response?.status === 403) {
        setLoadError("You don't have permission to view billing. This section is Owner only.");
      } else {
        setLoadError('Could not load billing information. Please try refreshing the page.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);


  if (isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Billing</h1>
        <SkeletonCard rows={4} />
      </div>
    );
  }

  if (loadError || !data) {
    return <div className={styles.page}>{loadError}</div>;
  }

  const usageRows: { label: string; item: { used: number; limit: number | null } }[] = [
    { label: 'Products', item: data.usage.products },
    { label: 'Orders this month', item: data.usage.ordersPerMonth },
    { label: 'Team members', item: data.usage.teamMembers },
    { label: 'AI insights this month', item: data.usage.aiInsightsPerMonth },
  ];

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Billing</h1>

      <div className={styles.currentPlanCard}>
        <div className={styles.currentPlanHeader}>
          <div className={styles.currentPlanIcon}>
            <CreditCard size={20} />
          </div>
          <div>
            <div className={styles.currentPlanLabel}>Current Plan</div>
            <div className={styles.currentPlanName}>{PLAN_LABELS[data.subscription.plan]}</div>
          </div>
        </div>

        <div className={styles.usageList}>
          {usageRows.map((row) => (
            <div key={row.label} className={styles.usageRow}>
              <div className={styles.usageRowTop}>
                <span>{row.label}</span>
                <span className={styles.usageValue}>{usageLabel(row.item)}</span>
              </div>
              <div className={styles.usageBarTrack}>
                <div
                  className={styles.usageBarFill}
                  style={{ width: `${usagePercent(row.item)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <h2 className={styles.compareTitle}>Compare Plans</h2>
      <div className={styles.planGrid}>
        {PLAN_TIERS.map((tier) => (
          <div
            key={tier.tier}
            className={`${styles.planCard} ${tier.tier === data.subscription.plan ? styles.planCardActive : ''}`}
          >
            <div className={styles.planName}>{PLAN_LABELS[tier.tier]}</div>
            <div className={styles.planPrice}>{tier.price}</div>
            <ul className={styles.planFeatures}>
              {tier.features.map((f) => (
                <li key={f}>
                  <Check size={14} /> {f}
                </li>
              ))}
            </ul>
            {tier.tier === data.subscription.plan ? (
              <div className={styles.currentBadge}>Current Plan</div>
            ) : (
              <button
                className={styles.upgradeButton}
                disabled
                title="Plan upgrades are coming soon"
                aria-label="Plan upgrades are coming soon"
              >
                Coming Soon
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
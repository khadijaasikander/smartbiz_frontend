import { useState, useEffect, useCallback, useMemo, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, Sparkles, TrendingUp, TrendingDown } from 'lucide-react';
import { AxiosError } from 'axios';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { api } from '../../services/api';
import { Drawer } from '../../components/ui/Drawer';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import type { Expense } from '../../types';
import styles from './Expenses.module.css';
import { SkeletonCard } from '../../components/ui/Skeleton';

function extractList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && 'results' in data) {
    return (data as { results: T[] }).results;
  }
  return [];
}

function extractFirstError(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const values = Object.values(data as Record<string, unknown>);
  if (values.length === 0) return null;
  const first = values[0];
  return Array.isArray(first) ? String(first[0]) : String(first);
}

const CATEGORY_OPTIONS = [
  { value: 'rent', label: 'Rent' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'supplies', label: 'Supplies' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'taxes', label: 'Taxes' },
  { value: 'other', label: 'Other' },
];

const CATEGORY_COLORS: Record<string, string> = {
  rent: '#5b35d5',
  utilities: '#7c5ce8',
  supplies: '#38bdf8',
  marketing: '#f59e0b',
  maintenance: '#22c55e',
  insurance: '#ef4444',
  taxes: '#6b6783',
  other: '#d4c8fa',
};

type DateRangeFilter = 'this_week' | 'this_month' | 'last_30_days' | 'all_time';
type AiFilter = 'all' | 'ai_only' | 'manual_only';
type InsightsPeriod = 'week' | 'month';

interface ExpenseFormState {
  amount: string;
  category: string;
  description: string;
  incurredAt: string;
}

const EMPTY_FORM: ExpenseFormState = {
  amount: '',
  category: '',
  description: '',
  incurredAt: new Date().toISOString().slice(0, 10),
};

interface InsightsTopCategory {
  category: string;
  label: string;
  total: string;
}

interface InsightsStats {
  period: InsightsPeriod;
  thisTotal: string;
  lastTotal: string;
  pctChange: number | null;
  topCategory: InsightsTopCategory | null;
  expenseCount: number;
}

interface InsightsResponse {
  stats: InsightsStats;
}

function isInDateRange(dateStr: string, range: DateRangeFilter): boolean {
  if (range === 'all_time') return true;

  const date = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  if (range === 'this_week') {
    const dayOfWeek = today.getDay();
    // getDay(): 0=Sunday..6=Saturday — normalize so Monday starts the week.
    const daysSinceMonday = (dayOfWeek + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - daysSinceMonday);
    return date >= monday && date <= today;
  }

  if (range === 'this_month') {
    return date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth();
  }

  // last_30_days
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(today.getDate() - 30);
  return date >= thirtyDaysAgo && date <= today;
}

export default function Expenses() {
  const { showToast } = useToast();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [isLoadingInsights, setIsLoadingInsights] = useState(true);
  const [narrative, setNarrative] = useState<string | null>(null);
  const [isLoadingNarrative, setIsLoadingNarrative] = useState(false);
  const [insightsPeriod, setInsightsPeriod] = useState<InsightsPeriod>('month');

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateRangeFilter, setDateRangeFilter] = useState<DateRangeFilter>('all_time');
  const [aiFilter, setAiFilter] = useState<AiFilter>('all');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [form, setForm] = useState<ExpenseFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await api.get('/expenses/');
      setExpenses(extractList<Expense>(res.data));
    } catch (err) {
      const axiosErr = err as AxiosError;
      if (axiosErr.response?.status === 403) {
        setLoadError("You don't have permission to view expenses. This section is Owner/Admin only.");
      } else {
        setLoadError('Could not load expenses. Please try refreshing the page.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Stats load fast (DB only) and render the banner immediately.
  const loadInsights = useCallback(async (period: InsightsPeriod) => {
    setIsLoadingInsights(true);
    try {
      const { data } = await api.get(`/expenses/insights/?period=${period}`);
      setInsights(data);
    } catch {
      // Non-fatal — banner just doesn't render. The rest of the page
      // (list, chart, add/edit) works fine without it.
      setInsights(null);
    } finally {
      setIsLoadingInsights(false);
    }
  }, []);

  // Narrative is the slow part (Gemini call) — fetched separately so
  // it never delays the stats above from showing. Failure here is
  // silent: the banner just shows numbers with no sentence.
  const loadNarrative = useCallback(async (period: InsightsPeriod) => {
    setIsLoadingNarrative(true);
    setNarrative(null);
    try {
      const { data } = await api.get(`/expenses/insights/narrative/?period=${period}`);
      setNarrative(data.narrative);
    } catch {
      setNarrative(null);
    } finally {
      setIsLoadingNarrative(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    loadInsights(insightsPeriod);
    loadNarrative(insightsPeriod);
  }, [loadInsights, loadNarrative, insightsPeriod]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (aiFilter === 'ai_only' && !e.isAiCategorized) return false;
      if (aiFilter === 'manual_only' && e.isAiCategorized) return false;
      if (!isInDateRange(e.incurredAt, dateRangeFilter)) return false;
      return true;
    });
  }, [expenses, categoryFilter, aiFilter, dateRangeFilter]);

  function openAddDrawer() {
    setEditingExpense(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(expense: Expense) {
    setEditingExpense(expense);
    setForm({
      amount: expense.amount,
      category: expense.category,
      description: expense.description,
      incurredAt: expense.incurredAt,
    });
    setFormError(null);
    setDrawerOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.amount || Number(form.amount) <= 0) {
      setFormError('Enter a valid amount.');
      return;
    }
    if (!form.incurredAt) {
      setFormError('Select a date.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingExpense) {
        const { data } = await api.patch(`/expenses/${editingExpense.id}/`, {
          amount: form.amount,
          category: form.category,
          description: form.description.trim(),
          incurredAt: form.incurredAt,
        });
        setExpenses((prev) => prev.map((exp) => (exp.id === data.id ? data : exp)));
        showToast('Expense updated.');
      } else {
        const payload: Record<string, unknown> = {
          amount: form.amount,
          description: form.description.trim(),
          incurredAt: form.incurredAt,
        };
        if (form.category) {
          payload.category = form.category;
        }

        const { data } = await api.post('/expenses/', payload);
        setExpenses((prev) => [data, ...prev]);

        if (data.isAiCategorized) {
          showToast(`Expense added — AI categorized as "${data.categoryDisplay}".`);
        } else {
          showToast('Expense added.');
        }
      }
      setDrawerOpen(false);
      loadInsights(insightsPeriod);
      loadNarrative(insightsPeriod);
    } catch (err) {
      const axiosErr = err as AxiosError<Record<string, string[]>>;
      setFormError(extractFirstError(axiosErr.response?.data) || 'Could not save expense.');
    } finally {
      setIsSaving(false);
    }
  }

  function requestDelete(expense: Expense) {
    setPendingDelete(expense);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await api.delete(`/expenses/${pendingDelete.id}/`);
      setExpenses((prev) => prev.filter((e) => e.id !== pendingDelete.id));
      showToast('Expense deleted.');
      setPendingDelete(null);
      loadInsights(insightsPeriod);
      loadNarrative(insightsPeriod);
    } catch {
      showToast('Could not delete expense.', 'error');
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  }

  const chartData = CATEGORY_OPTIONS.map((opt) => {
    const total = filteredExpenses
      .filter((e) => e.category === opt.value)
      .reduce((sum, e) => sum + Number(e.amount), 0);
    return { name: opt.label, value: total, category: opt.value };
  }).filter((entry) => entry.value > 0);

  const totalSpent = filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

  if (isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Expenses</h1>
        <SkeletonCard rows={5} />
      </div>
    );
  }

  if (loadError) {
    return <div className={styles.page}>{loadError}</div>;
  }

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <h1 className={styles.title}>Expenses</h1>
        <button className={styles.addButton} onClick={openAddDrawer}>
          <Plus size={16} /> Add Expense
        </button>
      </div>

      {isLoadingInsights && <div className={styles.insightBanner}>Loading insights...</div>}

      {!isLoadingInsights && insights && insights.stats.expenseCount > 0 && (
        <div className={styles.insightBanner}>
          <div className={styles.insightBannerHeader}>
            <div className={styles.periodToggleGroup}>
              <button
                className={`${styles.periodToggleButton} ${insightsPeriod === 'week' ? styles.periodToggleButtonActive : ''}`}
                onClick={() => setInsightsPeriod('week')}
              >
                This Week
              </button>
              <button
                className={`${styles.periodToggleButton} ${insightsPeriod === 'month' ? styles.periodToggleButtonActive : ''}`}
                onClick={() => setInsightsPeriod('month')}
              >
                This Month
              </button>
            </div>
          </div>

          <div className={styles.insightStatsRow}>
            <div className={styles.insightStat}>
              <span className={styles.insightStatLabel}>
                This {insightsPeriod === 'week' ? 'Week' : 'Month'}
              </span>
              <span className={styles.insightStatValue}>PKR {insights.stats.thisTotal}</span>
            </div>
            {insights.stats.pctChange !== null && (
              <div className={styles.insightStat}>
                <span className={styles.insightStatLabel}>
                  vs Last {insightsPeriod === 'week' ? 'Week' : 'Month'}
                </span>
                <span
                  className={`${styles.insightStatValue} ${
                    insights.stats.pctChange >= 0 ? styles.trendUp : styles.trendDown
                  }`}
                >
                  {insights.stats.pctChange >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                  {Math.abs(insights.stats.pctChange)}%
                </span>
              </div>
            )}
            {insights.stats.topCategory && (
              <div className={styles.insightStat}>
                <span className={styles.insightStatLabel}>Top Category</span>
                <span className={styles.insightStatValue}>{insights.stats.topCategory.label}</span>
              </div>
            )}
          </div>
          {isLoadingNarrative && (
            <div className={styles.insightNarrative}>
              <Sparkles size={13} className={styles.narrativeSpinIcon} /> Generating insight...
            </div>
          )}
          {!isLoadingNarrative && narrative && (
            <div className={styles.insightNarrative}>
              <Sparkles size={13} /> {narrative}
            </div>
          )}
        </div>
      )}

      {expenses.length === 0 ? (
        <div className={styles.emptyState}>
          No expenses logged yet. Click "Add Expense" to record your first one.
        </div>
      ) : (
        <>
          <div className={styles.filterRow}>
            <select
              className={styles.filterSelect}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              className={styles.filterSelect}
              value={dateRangeFilter}
              onChange={(e) => setDateRangeFilter(e.target.value as DateRangeFilter)}
            >
              <option value="all_time">All Time</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="last_30_days">Last 30 Days</option>
            </select>

            <div className={styles.aiFilterGroup}>
              <button
                className={`${styles.aiFilterButton} ${aiFilter === 'all' ? styles.aiFilterButtonActive : ''}`}
                onClick={() => setAiFilter('all')}
              >
                All
              </button>
              <button
                className={`${styles.aiFilterButton} ${aiFilter === 'ai_only' ? styles.aiFilterButtonActive : ''}`}
                onClick={() => setAiFilter('ai_only')}
              >
                <Sparkles size={12} /> AI-Categorized
              </button>
              <button
                className={`${styles.aiFilterButton} ${aiFilter === 'manual_only' ? styles.aiFilterButtonActive : ''}`}
                onClick={() => setAiFilter('manual_only')}
              >
                Manual
              </button>
            </div>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className={styles.emptyState}>No expenses match these filters.</div>
          ) : (
            <div className={styles.contentGrid}>
              <div className={styles.chartCard}>
                <div className={styles.chartHeader}>
                  <span>By Category</span>
                  <span className={styles.totalSpent}>PKR {totalSpent.toFixed(2)}</span>
                </div>
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                    >
                      {chartData.map((entry) => (
                        <Cell key={entry.category} fill={CATEGORY_COLORS[entry.category]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => `PKR ${Number(value).toFixed(2)}`} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className={styles.cardList}>
                {filteredExpenses.map((expense) => (
                  <div key={expense.id} className={styles.expenseCard}>
                    <div className={styles.expenseMain}>
                      <div className={styles.expenseTop}>
                        <span
                          className={styles.categoryDot}
                          style={{ backgroundColor: CATEGORY_COLORS[expense.category] }}
                        />
                        <span className={styles.categoryLabel}>{expense.categoryDisplay}</span>
                        {expense.isAiCategorized && (
                          <span className={styles.aiTag} title="Category suggested by AI">
                            <Sparkles size={11} /> AI
                          </span>
                        )}
                      </div>
                      {expense.description && (
                        <div className={styles.expenseDescription}>{expense.description}</div>
                      )}
                      <div className={styles.expenseDate}>
                        {new Date(expense.incurredAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className={styles.expenseRight}>
                      <span className={styles.expenseAmount}>PKR {expense.amount}</span>
                      <button
                        className={styles.iconButton}
                        onClick={() => openEditDrawer(expense)}
                        aria-label="Edit expense"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className={styles.iconButton}
                        onClick={() => requestDelete(expense)}
                        aria-label="Delete expense"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingExpense ? 'Edit Expense' : 'Add Expense'}
      >
        <form onSubmit={handleSubmit}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Amount (PKR)<span className="required-mark">*</span>
            </label>
            <input
              className={styles.formInput}
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
              placeholder="1500.00"
              required
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Date<span className="required-mark">*</span>
            </label>
            <input
              className={styles.formInput}
              type="date"
              value={form.incurredAt}
              onChange={(e) => setForm((prev) => ({ ...prev, incurredAt: e.target.value }))}
              required
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Category{!editingExpense && ' (optional)'}
            </label>
            <select
              className={styles.formInput}
              value={form.category}
              onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
              required={!!editingExpense}
            >
              {!editingExpense && <option value="">Let AI suggest from description</option>}
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {!editingExpense && (
              <div className={styles.hint}>
                <Sparkles size={12} /> Leave blank and add a description to auto-categorize
              </div>
            )}
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Description (optional)</label>
            <input
              className={styles.formInput}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="e.g. Electricity bill for July"
            />
          </div>

          {formError && <div className={styles.errorText}>{formError}</div>}

          <button type="submit" className={styles.submitButton} disabled={isSaving}>
            {isSaving ? 'Saving...' : editingExpense ? 'Save Changes' : 'Add Expense'}
          </button>
        </form>
      </Drawer>

      <ConfirmDialog
        isOpen={!!pendingDelete}
        title="Delete Expense"
        message={`Delete this ${pendingDelete?.categoryDisplay ?? ''} expense of PKR ${pendingDelete?.amount}? This can't be undone.`}
        confirmLabel="Delete"
        danger
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
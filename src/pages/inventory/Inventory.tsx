import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, PackagePlus, Tag } from 'lucide-react';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import type { Category, Product, StockStatus } from '../../types';
import styles from './Inventory.module.css';
import { SkeletonCard } from '../../components/ui/Skeleton';

function extractList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && 'results' in data) {
    return (data as { results: T[] }).results;
  }
  return [];
}

const STOCK_BADGE_VARIANT: Record<StockStatus, 'success' | 'warning' | 'danger'> = {
  in_stock: 'success',
  low_stock: 'warning',
  out_of_stock: 'danger',
};

const STOCK_BADGE_LABEL: Record<StockStatus, string> = {
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
};

// Mirrors the backend's stock-status logic so the badge updates
// immediately after a stock adjustment, without waiting on a refetch.
// ⚠️ Keep this boundary rule in sync with apps/inventory/models.py —
// if the backend changes its threshold comparison, update here too.
function computeStockStatus(stock: number, reorderThreshold: number): StockStatus {
  if (stock <= 0) return 'out_of_stock';
  if (stock <= reorderThreshold) return 'low_stock';
  return 'in_stock';
}

interface ProductFormState {
  name: string;
  category: string;
  costPrice: string;
  sellPrice: string;
  reorderThreshold: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  category: '',
  costPrice: '',
  sellPrice: '',
  reorderThreshold: '5',
};

export default function Inventory() {
  const { showToast } = useToast();
  const { user } = useAuth();
  // Backend already blocks employee-tier writes here (IsAdmin on
  // ProductViewSet for everything except GET and adjust_stock) —
  // disabling these buttons too just avoids a confusing 403 after
  // filling out a whole form. Stock adjustment stays enabled for
  // everyone, since employees ARE allowed to do that.
  const canManage = user?.role === 'owner' || user?.role === 'admin';

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustDirection, setAdjustDirection] = useState<'add' | 'remove'>('add');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [isAdjusting, setIsAdjusting] = useState(false);

  const [productPendingDelete, setProductPendingDelete] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [categoryDrawerOpen, setCategoryDrawerOpen] = useState(false);
  const [categoryNameInput, setCategoryNameInput] = useState('');
  const [categoryPendingDelete, setCategoryPendingDelete] = useState<Category | null>(null);
  const [isDeletingCategory, setIsDeletingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [productsRes, categoriesRes] = await Promise.all([
        api.get('/inventory/products/'),
        api.get('/inventory/categories/'),
      ]);
      setProducts(extractList<Product>(productsRes.data));
      setCategories(extractList<Category>(categoriesRes.data));
    } catch {
      setLoadError('Could not load inventory. Please try refreshing the page.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts =
    categoryFilter === 'all'
      ? products
      : products.filter((p) => String(p.category) === categoryFilter);

  function openAddDrawer() {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(product: Product) {
    setEditingProduct(product);
    setForm({
      name: product.name,
      category: String(product.category),
      costPrice: String(product.costPrice),
      sellPrice: String(product.sellPrice),
      reorderThreshold: String(product.reorderThreshold),
    });
    setFormError(null);
    setDrawerOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim() || !form.category) {
      setFormError('Name, SKU, and category are required.');
      return;
    }

    setIsSaving(true);
    const payload = {
      name: form.name.trim(),
      category: Number(form.category),
      costPrice: form.costPrice || '0',
      sellPrice: form.sellPrice || '0',
      reorderThreshold: Number(form.reorderThreshold) || 0,
    };

    try {
      if (editingProduct) {
        const { data } = await api.patch(`/inventory/products/${editingProduct.id}/`, payload);
        setProducts((prev) => prev.map((p) => (p.id === data.id ? data : p)));
        showToast(`"${data.name}" updated successfully.`);
      } else {
        const { data } = await api.post('/inventory/products/', payload);
        setProducts((prev) => [data, ...prev]);
        showToast(`"${data.name}" added to inventory.`);
      }
      setDrawerOpen(false);
    } catch (err) {
      const axiosErr = err as AxiosError<Record<string, string[]>>;
      const data = axiosErr.response?.data;
      const firstError = data ? Object.values(data)[0]?.[0] : null;
      setFormError(firstError || 'Could not save product. Please check the fields.');
    } finally {
      setIsSaving(false);
    }
  }

  function requestDelete(product: Product) {
    setProductPendingDelete(product);
  }

  async function confirmDelete() {
    if (!productPendingDelete) return;
    setIsDeleting(true);
    try {
      await api.delete(`/inventory/products/${productPendingDelete.id}/`);
      setProducts((prev) => prev.filter((p) => p.id !== productPendingDelete.id));
      showToast(`"${productPendingDelete.name}" deleted.`);
      setProductPendingDelete(null);
    } catch (err) {
      const axiosErr = err as AxiosError<{ detail?: string }>;
      const message =
        axiosErr.response?.status === 409
          ? axiosErr.response.data?.detail || 'Cannot delete — this product has existing orders or stock history.'
          : 'Could not delete product.';
      showToast(message, 'error');
      setProductPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  }

  function openAdjustModal(product: Product) {
    setAdjustingProduct(product);
    setAdjustAmount('');
    setAdjustDirection('add');
    setAdjustNote('');
    setAdjustError(null);
  }

  async function handleAdjustSubmit(e: FormEvent) {
    e.preventDefault();
    if (!adjustingProduct) return;

    const amount = Number(adjustAmount);
    if (!amount || amount <= 0) {
      setAdjustError('Enter a quantity greater than zero.');
      return;
    }

    setIsAdjusting(true);
    setAdjustError(null);
    try {
      const delta = adjustDirection === 'add' ? amount : -amount;
      const { data } = await api.post(`/inventory/products/${adjustingProduct.id}/adjust-stock/`, {
        delta,
        reason: 'manual_adjustment',
        note: adjustNote,
      });
      setProducts((prev) =>
        prev.map((p) =>
          p.id === adjustingProduct.id
            ? {
                ...p,
                currentStockCached: data.newStock,
                stockStatus: computeStockStatus(data.newStock, p.reorderThreshold),
              }
            : p
        )
      );
      showToast(`Stock updated — ${data.newStock} units now in stock.`);
      setAdjustingProduct(null);
    } catch (err) {
      const axiosErr = err as AxiosError<{ delta?: string[] }>;
      setAdjustError(axiosErr.response?.data?.delta?.[0] || 'Could not adjust stock.');
    } finally {
      setIsAdjusting(false);
    }
  }

  function openCategoryDrawer() {
    setCategoryNameInput('');
    setCategoryError(null);
    setCategoryDrawerOpen(true);
  }

  function requestDeleteCategory(category: Category) {
    setCategoryPendingDelete(category);
  }

  async function confirmDeleteCategory() {
    if (!categoryPendingDelete) return;
    setIsDeletingCategory(true);
    try {
      await api.delete(`/inventory/categories/${categoryPendingDelete.id}/`);
      setCategories((prev) => prev.filter((c) => c.id !== categoryPendingDelete.id));
      showToast(`Category "${categoryPendingDelete.name}" deleted.`);
      setCategoryPendingDelete(null);
    } catch (err) {
      const axiosErr = err as AxiosError<{ detail?: string }>;
      showToast(axiosErr.response?.data?.detail || 'Could not delete category. It may still be in use.', 'error');
      setCategoryPendingDelete(null);
    } finally {
      setIsDeletingCategory(false);
    }
  }

  async function handleCategorySubmit(e: FormEvent) {
    e.preventDefault();
    setCategoryError(null);

    if (!categoryNameInput.trim()) {
      setCategoryError('Category name is required.');
      return;
    }

    setIsSavingCategory(true);
    try {
      const { data } = await api.post('/inventory/categories/', { name: categoryNameInput.trim() });
      setCategories((prev) => [...prev, data]);
      showToast(`Category "${data.name}" created.`);
      setCategoryNameInput('');
    } catch (err) {
      const axiosErr = err as AxiosError<Record<string, string[]>>;
      const firstError = axiosErr.response?.data ? Object.values(axiosErr.response.data)[0]?.[0] : null;
      setCategoryError(firstError || 'Could not create category.');
    } finally {
      setIsSavingCategory(false);
    }
  }

  if (isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Inventory</h1>
        <div className={styles.grid}>
          <SkeletonCard rows={3} />
          <SkeletonCard rows={3} />
          <SkeletonCard rows={3} />
        </div>
      </div>
    );
  }

  if (loadError) {
    return <div className={styles.page}>{loadError}</div>;
  }

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <h1 className={styles.title}>Inventory</h1>
        <div className={styles.controls}>
          <select
            className={styles.select}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
          {canManage && (
            <button className={styles.secondaryButton} onClick={openCategoryDrawer}>
              <Tag size={16} /> Manage Categories
            </button>
          )}
          <button
            className={styles.addButton}
            onClick={openAddDrawer}
            disabled={!canManage}
            title={!canManage ? 'Only owners and admins can add products' : undefined}
            style={{ opacity: canManage ? 1 : 0.5, cursor: canManage ? 'pointer' : 'not-allowed' }}
          >
            <Plus size={16} /> Add Product
          </button>
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className={styles.emptyState}>
          No products yet. Click "Add Product" to create your first one.
        </div>
      ) : (
        <div className={styles.grid}>
          {filteredProducts.map((product) => (
            <div key={product.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <div className={styles.productName}>{product.name}</div>
                </div>
                <Badge variant={STOCK_BADGE_VARIANT[product.stockStatus]}>
                  {STOCK_BADGE_LABEL[product.stockStatus]}
                </Badge>
              </div>

              <div className={styles.priceRow}>
                <span className={styles.priceLabel}>Cost / Sell</span>
                <span>PKR {product.costPrice} / {product.sellPrice}</span>
              </div>

              <div className={styles.stockRow}>
                <span className={styles.stockCount}>
                  {product.currentStockCached} in stock
                </span>
              </div>

              <div className={styles.cardActions}>
                <button className={styles.actionButton} onClick={() => openAdjustModal(product)}>
                  <PackagePlus size={14} /> Stock
                </button>
                {canManage && (
                  <>
                    <button className={styles.actionButton} onClick={() => openEditDrawer(product)}>
                      <Pencil size={14} /> Edit
                    </button>
                    <button
                      className={`${styles.actionButton} ${styles.deleteButton}`}
                      onClick={() => requestDelete(product)}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </>
                )}
              </div>            </div>
          ))}
        </div>
      )}

      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingProduct ? 'Edit Product' : 'Add Product'}
      >
        <form onSubmit={handleSubmit}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>Product Name</label>
            <input
              className={styles.formInput}
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Cappuccino"
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Category</label>
            <select
              className={styles.formInput}
              value={form.category}
              onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
            >
              <option value="">Select a category</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.formRow}>
            <div className={styles.formField}>
              <label className={styles.formLabel}>Cost Price (PKR)</label>
              <input
                className={styles.formInput}
                type="number"
                step="0.01"
                value={form.costPrice}
                onChange={(e) => setForm((prev) => ({ ...prev, costPrice: e.target.value }))}
              />
            </div>
            <div className={styles.formField}>
              <label className={styles.formLabel}>Sell Price (PKR)</label>
              <input
                className={styles.formInput}
                type="number"
                step="0.01"
                value={form.sellPrice}
                onChange={(e) => setForm((prev) => ({ ...prev, sellPrice: e.target.value }))}
              />
            </div>
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Reorder Threshold</label>
            <input
              className={styles.formInput}
              type="number"
              value={form.reorderThreshold}
              onChange={(e) => setForm((prev) => ({ ...prev, reorderThreshold: e.target.value }))}
            />
          </div>

          {formError && <div className={styles.errorText}>{formError}</div>}

          <button type="submit" className={styles.submitButton} disabled={isSaving}>
            {isSaving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
          </button>
        </form>
      </Drawer>

      <Drawer
        isOpen={categoryDrawerOpen}
        onClose={() => setCategoryDrawerOpen(false)}
        title="Manage Categories"
      >
        <form onSubmit={handleCategorySubmit}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>Category Name</label>
            <input
              className={styles.formInput}
              value={categoryNameInput}
              onChange={(e) => setCategoryNameInput(e.target.value)}
              placeholder="e.g. Beverages"
              autoFocus
            />
          </div>

          {categoryError && <div className={styles.errorText}>{categoryError}</div>}

          <button type="submit" className={styles.submitButton} disabled={isSavingCategory}>
            {isSavingCategory ? 'Saving...' : 'Create Category'}
          </button>
        </form>

        <div className={styles.formField}>
          <label className={styles.formLabel}>Existing Categories</label>
          {categories.length === 0 ? (
            <p className={styles.sku}>No categories yet.</p>
          ) : (
            <div className={styles.categoryList}>
              {categories.map((category) => (
                <div key={category.id} className={styles.categoryListRow}>
                  <span>
                    {category.name}
                    {category.isGlobal && (
                      <span className={styles.categoryGlobalTag}>Global</span>
                    )}
                  </span>
                  {!category.isGlobal && (
                    <button
                      type="button"
                      className={styles.categoryDeleteButton}
                      onClick={() => requestDeleteCategory(category)}
                      aria-label={`Delete ${category.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Drawer>

      <Modal
        isOpen={!!adjustingProduct}
        onClose={() => setAdjustingProduct(null)}
        title={`Adjust Stock — ${adjustingProduct?.name ?? ''}`}
      >
        <form onSubmit={handleAdjustSubmit}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>Direction</label>
            <div className={styles.radioGroup}>
              <div
                className={`${styles.radioOption} ${adjustDirection === 'add' ? styles.radioOptionActive : ''}`}
                onClick={() => setAdjustDirection('add')}
              >
                Add Stock
              </div>
              <div
                className={`${styles.radioOption} ${adjustDirection === 'remove' ? styles.radioOptionActive : ''}`}
                onClick={() => setAdjustDirection('remove')}
              >
                Remove Stock
              </div>
            </div>
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Quantity</label>
            <input
              className={styles.formInput}
              type="number"
              min="1"
              value={adjustAmount}
              onChange={(e) => setAdjustAmount(e.target.value)}
              placeholder="e.g. 20"
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Note (optional)</label>
            <input
              className={styles.formInput}
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              placeholder="e.g. Delivery from supplier"
            />
          </div>

          {adjustError && <div className={styles.errorText}>{adjustError}</div>}

          <button type="submit" className={styles.submitButton} disabled={isAdjusting}>
            {isAdjusting ? 'Saving...' : 'Confirm Adjustment'}
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!productPendingDelete}
        title="Delete Product"
        message={`Are you sure you want to delete "${productPendingDelete?.name}"? This can't be undone.`}
        confirmLabel="Delete"
        danger
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setProductPendingDelete(null)}
      />

      <ConfirmDialog
        isOpen={!!categoryPendingDelete}
        title="Delete Category"
        message={`Are you sure you want to delete "${categoryPendingDelete?.name}"? Categories still assigned to products can't be deleted — reassign those products first.`}
        confirmLabel="Delete"
        danger
        isLoading={isDeletingCategory}
        onConfirm={confirmDeleteCategory}
        onCancel={() => setCategoryPendingDelete(null)}
      />
    </div>
  );
}
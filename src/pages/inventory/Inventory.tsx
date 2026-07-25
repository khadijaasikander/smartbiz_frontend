import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, PackagePlus, Tag } from 'lucide-react';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import type { Category, Product, StockStatus } from '../../types';
import styles from './Inventory.module.css';

// Helper — DRF may or may not paginate depending on settings; this
// handles both shapes so the page doesn't silently show only the
// first page (the exact SpendWise pagination bug this guards against).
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

interface ProductFormState {
  name: string;
  sku: string;
  category: string;
  cost_price: string;
  sell_price: string;
  reorder_threshold: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  sku: '',
  category: '',
  cost_price: '',
  sell_price: '',
  reorder_threshold: '5',
};

export default function Inventory() {
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Add/Edit Product drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Stock adjustment modal state
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustDirection, setAdjustDirection] = useState<'add' | 'remove'>('add');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [isAdjusting, setIsAdjusting] = useState(false);

  // Delete confirmation state
  const [productPendingDelete, setProductPendingDelete] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Add Category drawer state
  const [categoryDrawerOpen, setCategoryDrawerOpen] = useState(false);
  const [categoryNameInput, setCategoryNameInput] = useState('');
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
      sku: product.sku,
      category: String(product.category),
      cost_price: String(product.cost_price),
      sell_price: String(product.sell_price),
      reorder_threshold: String(product.reorder_threshold),
    });
    setFormError(null);
    setDrawerOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim() || !form.sku.trim() || !form.category) {
      setFormError('Name, SKU, and category are required.');
      return;
    }

    setIsSaving(true);
    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: Number(form.category),
      cost_price: form.cost_price || '0',
      sell_price: form.sell_price || '0',
      reorder_threshold: Number(form.reorder_threshold) || 0,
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
          p.id === adjustingProduct.id ? { ...p, current_stock_cached: data.new_stock } : p
        )
      );
      showToast(`Stock updated — ${data.new_stock} units now in stock.`);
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
      setCategoryDrawerOpen(false);
    } catch (err) {
      const axiosErr = err as AxiosError<Record<string, string[]>>;
      const firstError = axiosErr.response?.data ? Object.values(axiosErr.response.data)[0]?.[0] : null;
      setCategoryError(firstError || 'Could not create category.');
    } finally {
      setIsSavingCategory(false);
    }
  }

  if (isLoading) {
    return <div className={styles.page}>Loading inventory...</div>;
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
          <button className={styles.secondaryButton} onClick={openCategoryDrawer}>
            <Tag size={16} /> Add Category
          </button>
          <button className={styles.addButton} onClick={openAddDrawer}>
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
                  <div className={styles.sku}>{product.sku}</div>
                </div>
                <Badge variant={STOCK_BADGE_VARIANT[product.stock_status]}>
                  {STOCK_BADGE_LABEL[product.stock_status]}
                </Badge>
              </div>

              <div className={styles.priceRow}>
                <span className={styles.priceLabel}>Cost / Sell</span>
                <span>PKR {product.cost_price} / {product.sell_price}</span>
              </div>

              <div className={styles.stockRow}>
                <span className={styles.stockCount}>
                  {product.current_stock_cached} in stock
                </span>
              </div>

              <div className={styles.cardActions}>
                <button className={styles.actionButton} onClick={() => openAdjustModal(product)}>
                  <PackagePlus size={14} /> Stock
                </button>
                <button className={styles.actionButton} onClick={() => openEditDrawer(product)}>
                  <Pencil size={14} /> Edit
                </button>
                <button
                  className={`${styles.actionButton} ${styles.deleteButton}`}
                  onClick={() => requestDelete(product)}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Product Drawer */}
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
            <label className={styles.formLabel}>SKU</label>
            <input
              className={styles.formInput}
              value={form.sku}
              onChange={(e) => setForm((prev) => ({ ...prev, sku: e.target.value }))}
              placeholder="BEV-001"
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
                value={form.cost_price}
                onChange={(e) => setForm((prev) => ({ ...prev, cost_price: e.target.value }))}
              />
            </div>
            <div className={styles.formField}>
              <label className={styles.formLabel}>Sell Price (PKR)</label>
              <input
                className={styles.formInput}
                type="number"
                step="0.01"
                value={form.sell_price}
                onChange={(e) => setForm((prev) => ({ ...prev, sell_price: e.target.value }))}
              />
            </div>
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Reorder Threshold</label>
            <input
              className={styles.formInput}
              type="number"
              value={form.reorder_threshold}
              onChange={(e) => setForm((prev) => ({ ...prev, reorder_threshold: e.target.value }))}
            />
          </div>

          {formError && <div className={styles.errorText}>{formError}</div>}

          <button type="submit" className={styles.submitButton} disabled={isSaving}>
            {isSaving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
          </button>
        </form>
      </Drawer>

      {/* Add Category Drawer */}
      <Drawer
        isOpen={categoryDrawerOpen}
        onClose={() => setCategoryDrawerOpen(false)}
        title="Add Category"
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
      </Drawer>

      {/* Stock Adjustment Modal */}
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

      {/* Delete Confirmation */}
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
    </div>
  );
}
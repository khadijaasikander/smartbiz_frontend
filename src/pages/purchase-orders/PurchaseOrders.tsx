import { useState, useEffect, useCallback, useMemo, useRef, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Plus, Eye, X, Pencil, Trash2 } from 'lucide-react';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import { Drawer } from '../../components/ui/Drawer';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import type { PurchaseOrder, PurchaseOrderStatus, Vendor, Product, VendorProduct } from '../../types';
import styles from './PurchaseOrders.module.css';
import { SkeletonTableRow } from '../../components/ui/Skeleton';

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

const STATUS_BADGE_VARIANT: Record<PurchaseOrderStatus, 'gray' | 'info' | 'success' | 'danger'> = {
  draft: 'gray',
  sent: 'info',
  received: 'success',
  cancelled: 'danger',
};

const STATUS_LABEL: Record<PurchaseOrderStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  received: 'Received',
  cancelled: 'Cancelled',
};

interface ItemRow {
  productId: string;
  quantity: string;
  unitCost: string;
}

export default function PurchaseOrders() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const canManage = user?.role === 'owner' || user?.role === 'admin';
  const consumedShortcutRef = useRef(false);

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [vendorProducts, setVendorProducts] = useState<VendorProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingPO, setEditingPO] = useState<PurchaseOrder | null>(null);
  const [vendorId, setVendorId] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [itemRows, setItemRows] = useState<ItemRow[]>([{ productId: '', quantity: '1', unitCost: '' }]);
  const [saveAction, setSaveAction] = useState<'draft' | 'send'>('draft');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const [poPendingCancel, setPoPendingCancel] = useState<PurchaseOrder | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [poPendingDelete, setPoPendingDelete] = useState<PurchaseOrder | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [posRes, vendorsRes, productsRes, vendorProductsRes] = await Promise.all([
        api.get('/purchase-orders/'),
        api.get('/vendors/'),
        api.get('/inventory/products/'),
        api.get('/vendor-products/'),
      ]);
      setPurchaseOrders(extractList<PurchaseOrder>(posRes.data));
      setVendors(extractList<Vendor>(vendorsRes.data));
      setProducts(extractList<Product>(productsRes.data));
      setVendorProducts(extractList<VendorProduct>(vendorProductsRes.data));
    } catch {
      setLoadError('Could not load purchase orders. Please try refreshing the page.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handles the "Create PO" shortcut from a vendor's price-list row —
  // runs once, after data has actually loaded, so the vendor/product
  // being pre-selected are real records this page fetched itself
  // (never trusted from the URL directly). Clears the query params
  // afterward so a page refresh doesn't keep re-triggering it.
  useEffect(() => {
    if (isLoading || consumedShortcutRef.current) return;
    const shortcutVendorId = searchParams.get('vendorId');
    const shortcutProductId = searchParams.get('productId');
    if (!shortcutVendorId || !shortcutProductId) return;

    const vendorExists = vendors.some((v) => String(v.id) === shortcutVendorId);
    const vendorProduct = vendorProducts.find(
      (vp) => String(vp.vendor) === shortcutVendorId && String(vp.product) === shortcutProductId
    );

    if (vendorExists && vendorProduct) {
      setVendorId(shortcutVendorId);
      setItemRows([
        { productId: shortcutProductId, quantity: '1', unitCost: vendorProduct.supplyPrice },
      ]);
      setEditingPO(null);
      setSaveAction('draft');
      setFormError(null);
      setDrawerOpen(true);
    }

    consumedShortcutRef.current = true;
    setSearchParams({}, { replace: true });
  }, [isLoading, vendors, vendorProducts, searchParams, setSearchParams]);

  function openNewPODrawer() {
    setEditingPO(null);
    setVendorId('');
    setExpectedDeliveryDate('');
    setNotes('');
    setItemRows([{ productId: '', quantity: '1', unitCost: '' }]);
    setSaveAction('draft');
    setFormError(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(po: PurchaseOrder) {
    setEditingPO(po);
    setVendorId(String(po.vendor));
    setExpectedDeliveryDate(po.expectedDeliveryDate ?? '');
    setNotes(po.notes);
    setItemRows(
      po.items.map((item) => ({
        productId: String(item.product),
        quantity: String(item.quantity),
        unitCost: item.unitCost,
      }))
    );
    setSaveAction('draft');
    setFormError(null);
    setDrawerOpen(true);
    setSelectedPO(null);
  }

  function addItemRow() {
    setItemRows((prev) => [...prev, { productId: '', quantity: '1', unitCost: '' }]);
  }

  function removeItemRow(index: number) {
    setItemRows((prev) => prev.filter((_, i) => i !== index));
  }

  function updateItemRow(index: number, field: keyof ItemRow, value: string) {
    setItemRows((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  const vendorProductIds = new Set(
    vendorProducts.filter((vp) => String(vp.vendor) === vendorId).map((vp) => vp.product)
  );
  const filteredProducts = vendorId ? products.filter((p) => vendorProductIds.has(p.id)) : [];

  // While editing a draft, a product already on one of its item rows
  // must stay selectable/visible even if the vendor's price list has
  // since changed (e.g. that product was removed from it) — otherwise
  // editing an older draft could silently blank out a legitimate
  // existing line item.
  const productOptions = useMemo(() => {
    if (!editingPO) return filteredProducts;
    const baseIds = new Set(filteredProducts.map((p) => p.id));
    const extra = products.filter(
      (p) => !baseIds.has(p.id) && itemRows.some((row) => row.productId === String(p.id))
    );
    return [...filteredProducts, ...extra];
  }, [filteredProducts, editingPO, products, itemRows]);

  function handleVendorChange(newVendorId: string) {
    setVendorId(newVendorId);
    if (!editingPO) {
      setItemRows([{ productId: '', quantity: '1', unitCost: '' }]);
    }
  }

  function handleProductSelect(index: number, productId: string) {
    const vendorProduct = vendorProducts.find(
      (vp) => String(vp.product) === productId && String(vp.vendor) === vendorId
    );
    setItemRows((prev) =>
      prev.map((row, i) =>
        i === index
          ? { ...row, productId, unitCost: vendorProduct ? vendorProduct.supplyPrice : row.unitCost }
          : row
      )
    );
  }

  const estimatedTotal = itemRows.reduce((sum, row) => {
    const qty = Number(row.quantity) || 0;
    const cost = Number(row.unitCost) || 0;
    return sum + qty * cost;
  }, 0);

  async function handleSavePO(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!vendorId) {
      setFormError('Select a vendor.');
      return;
    }

    const validItems = itemRows
      .filter((row) => row.productId && Number(row.quantity) > 0 && Number(row.unitCost) >= 0)
      .map((row) => ({
        product: Number(row.productId),
        quantity: Number(row.quantity),
        unitCost: row.unitCost,
      }));

    if (validItems.length === 0) {
      setFormError('Add at least one product with a quantity and unit cost.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingPO) {
        const { data } = await api.patch(`/purchase-orders/${editingPO.id}/`, {
          vendor: Number(vendorId),
          expectedDeliveryDate: expectedDeliveryDate || null,
          notes: notes.trim(),
          items: validItems,
        });
        setPurchaseOrders((prev) => prev.map((po) => (po.id === data.id ? data : po)));
        showToast(`Purchase order ${data.poNumber} updated.`);
      } else {
        const { data } = await api.post('/purchase-orders/', {
          vendor: Number(vendorId),
          expectedDeliveryDate: expectedDeliveryDate || null,
          notes: notes.trim(),
          items: validItems,
          sendImmediately: saveAction === 'send',
        });
        setPurchaseOrders((prev) => [data, ...prev]);
        showToast(
          saveAction === 'send'
            ? `Purchase order ${data.poNumber} sent to vendor.`
            : `Purchase order ${data.poNumber} saved as draft.`
        );
      }
      setDrawerOpen(false);
    } catch (err) {
      const axiosErr = err as AxiosError;
      setFormError(extractFirstError(axiosErr.response?.data) || 'Could not save purchase order.');
    } finally {
      setIsSaving(false);
    }
  }

  function openDetail(po: PurchaseOrder) {
    setSelectedPO(po);
  }

  async function handleSendToVendor() {
    if (!selectedPO) return;
    setIsTransitioning(true);
    try {
      const { data } = await api.post(`/purchase-orders/${selectedPO.id}/send/`);
      setPurchaseOrders((prev) => prev.map((po) => (po.id === data.id ? data : po)));
      showToast(`Purchase order ${data.poNumber} sent to vendor.`);
      setSelectedPO(null);
    } catch {
      showToast('Could not send purchase order.', 'error');
    } finally {
      setIsTransitioning(false);
    }
  }

  async function handleReceive() {
    if (!selectedPO) return;
    setIsTransitioning(true);
    try {
      const { data } = await api.post(`/purchase-orders/${selectedPO.id}/receive/`);
      setPurchaseOrders((prev) => prev.map((po) => (po.id === data.id ? data : po)));
      showToast(`Purchase order ${data.poNumber} marked as received.`);
      setSelectedPO(null);
      api.get('/inventory/products/').then((res) => setProducts(extractList<Product>(res.data)));
    } catch {
      showToast('Could not mark purchase order as received.', 'error');
    } finally {
      setIsTransitioning(false);
    }
  }

  function requestCancel(po: PurchaseOrder) {
    setPoPendingCancel(po);
  }

  async function confirmCancel() {
    if (!poPendingCancel) return;
    setIsCancelling(true);
    try {
      const { data } = await api.post(`/purchase-orders/${poPendingCancel.id}/cancel/`);
      setPurchaseOrders((prev) => prev.map((po) => (po.id === data.id ? data : po)));
      showToast(`Purchase order ${data.poNumber} cancelled.`);
      setPoPendingCancel(null);
      setSelectedPO(null);
    } catch (err) {
      // Surfaces the real backend message — e.g. the 24-hour
      // cancellation-window error — instead of a generic one that
      // would hide the actual reason from the user.
      const axiosErr = err as AxiosError;
      showToast(extractFirstError(axiosErr.response?.data) || 'Could not cancel purchase order.', 'error');
    } finally {
      setIsCancelling(false);
    }
  }

  function requestDelete(po: PurchaseOrder) {
    setPoPendingDelete(po);
  }

  async function confirmDelete() {
    if (!poPendingDelete) return;
    setIsDeleting(true);
    try {
      await api.delete(`/purchase-orders/${poPendingDelete.id}/`);
      setPurchaseOrders((prev) => prev.filter((po) => po.id !== poPendingDelete.id));
      showToast(`Purchase order ${poPendingDelete.poNumber} deleted.`);
      setPoPendingDelete(null);
      setSelectedPO(null);
    } catch {
      showToast('Could not delete purchase order.', 'error');
      setPoPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>Purchase Orders</h1>
        </div>
        <div className={styles.tableWrapper}>
          <SkeletonTableRow columns={6} />
          <SkeletonTableRow columns={6} />
          <SkeletonTableRow columns={6} />
          <SkeletonTableRow columns={6} />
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
        <h1 className={styles.title}>Purchase Orders</h1>
        <button
          className={styles.addButton}
          onClick={openNewPODrawer}
          disabled={!canManage}
          title={!canManage ? 'Only owners and admins can create purchase orders' : undefined}
          style={{ opacity: canManage ? 1 : 0.5, cursor: canManage ? 'pointer' : 'not-allowed' }}
        >
          <Plus size={16} /> New Purchase Order
        </button>
      </div>

      {purchaseOrders.length === 0 ? (
        <div className={styles.emptyState}>
          No purchase orders yet. Click "New Purchase Order" to restock from a vendor.
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table>
            <thead>
              <tr>
                <th>PO #</th>
                <th>Vendor</th>
                <th>Total</th>
                <th>Status</th>
                <th>Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {purchaseOrders.map((po) => (
                <tr key={po.id}>
                  <td className={styles.poNumber}>{po.poNumber}</td>
                  <td>{po.vendorName}</td>
                  <td>PKR {po.totalComputed}</td>
                  <td>
                    <Badge variant={STATUS_BADGE_VARIANT[po.status]}>{STATUS_LABEL[po.status]}</Badge>
                  </td>
                  <td>{new Date(po.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button className={styles.viewButton} onClick={() => openDetail(po)}>
                      <Eye size={14} /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingPO ? `Edit Draft — ${editingPO.poNumber}` : 'New Purchase Order'}
      >
        <form onSubmit={handleSavePO}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Vendor<span className="required-mark">*</span>
            </label>
            <select
              className={styles.formInput}
              value={vendorId}
              onChange={(e) => handleVendorChange(e.target.value)}
              required
              disabled={!!editingPO}
            >
              <option value="">Select a vendor</option>
              {vendors.map((v) => (
                <option key={v.id} value={String(v.id)}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Expected Delivery Date<span className="required-mark">*</span>
            </label>
            <input
              className={styles.formInput}
              type="date"
              value={expectedDeliveryDate}
              onChange={(e) => setExpectedDeliveryDate(e.target.value)}
              required
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Notes (optional)</label>
            <input
              className={styles.formInput}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Restock for August"
            />
          </div>

          <div className={styles.itemsSection}>
            <div className={styles.itemsSectionTitle}>Items</div>

            {vendorId && filteredProducts.length === 0 && (
              <div className={styles.mutedNote}>
                This vendor has no products in their price list yet — add one from the Vendors page first.
              </div>
            )}

            {itemRows.map((row, index) => (
              <div key={index} className={styles.itemRow}>
                <select
                  className={styles.itemSelect}
                  value={row.productId}
                  onChange={(e) => handleProductSelect(index, e.target.value)}
                  disabled={!vendorId}
                >
                  <option value="">{vendorId ? 'Select product' : 'Select a vendor first'}</option>
                  {productOptions.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  className={styles.itemQtyInput}
                  type="number"
                  min="1"
                  value={row.quantity}
                  onChange={(e) => updateItemRow(index, 'quantity', e.target.value)}
                  placeholder="Qty"
                />
                <input
                  className={styles.itemQtyInput}
                  type="number"
                  step="0.01"
                  min="0"
                  value={row.unitCost}
                  onChange={(e) => updateItemRow(index, 'unitCost', e.target.value)}
                  placeholder="Unit cost"
                />
                <button
                  type="button"
                  className={styles.removeItemButton}
                  onClick={() => removeItemRow(index)}
                  disabled={itemRows.length === 1}
                  title="Remove item"
                >
                  <X size={16} />
                </button>
              </div>
            ))}

            <button type="button" className={styles.addItemButton} onClick={addItemRow} disabled={!vendorId}>
              <Plus size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> Add Item
            </button>

            <div className={styles.estimatedTotal}>
              <span>Estimated Total</span>
              <span>PKR {estimatedTotal.toFixed(2)}</span>
            </div>
          </div>

          {!editingPO && (
            <div className={styles.itemsSection}>
              <div className={styles.itemsSectionTitle}>What happens next?</div>
              <div className={styles.saveActionGroup}>
                <label className={styles.saveActionOption}>
                  <input
                    type="radio"
                    name="saveAction"
                    checked={saveAction === 'draft'}
                    onChange={() => setSaveAction('draft')}
                  />
                  Save as Draft — review before sending
                </label>
                <label className={styles.saveActionOption}>
                  <input
                    type="radio"
                    name="saveAction"
                    checked={saveAction === 'send'}
                    onChange={() => setSaveAction('send')}
                  />
                  Send to Vendor now
                </label>
              </div>
            </div>
          )}

          {formError && <div className={styles.errorText}>{formError}</div>}

          <button type="submit" className={styles.submitButton} disabled={isSaving}>
            {isSaving
              ? 'Saving...'
              : editingPO
              ? 'Save Changes'
              : saveAction === 'send'
              ? 'Create & Send to Vendor'
              : 'Save as Draft'}
          </button>
        </form>
      </Drawer>

      <Drawer
        isOpen={!!selectedPO}
        onClose={() => setSelectedPO(null)}
        title={selectedPO ? `Purchase Order ${selectedPO.poNumber}` : ''}
      >
        {selectedPO && (
          <>
            <div className={styles.detailMeta}>
              <div>
                <div className={styles.detailField}>Vendor</div>
                <div className={styles.detailValue}>{selectedPO.vendorName}</div>
              </div>
              <Badge variant={STATUS_BADGE_VARIANT[selectedPO.status]}>
                {STATUS_LABEL[selectedPO.status]}
              </Badge>
            </div>

            {selectedPO.notes && <div className={styles.notesBlock}>{selectedPO.notes}</div>}

            <table className={styles.itemsTable}>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Unit Cost</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {selectedPO.items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.productName}</td>
                    <td>{item.quantity}</td>
                    <td>PKR {item.unitCost}</td>
                    <td>PKR {item.subtotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className={styles.detailTotal}>
              <span>Total</span>
              <span>PKR {selectedPO.totalComputed}</span>
            </div>

            {canManage && (
              <div className={styles.transitionActions}>
                {selectedPO.status === 'draft' && (
                  <>
                    <button
                      className={styles.transitionButton}
                      onClick={handleSendToVendor}
                      disabled={isTransitioning}
                    >
                      Send to Vendor
                    </button>
                    <button
                      className={styles.secondaryActionButton}
                      onClick={() => openEditDrawer(selectedPO)}
                      disabled={isTransitioning}
                    >
                      <Pencil size={14} /> Edit
                    </button>
                    <button
                      className={styles.deleteOrderButton}
                      onClick={() => requestDelete(selectedPO)}
                      disabled={isTransitioning}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </>
                )}

                {selectedPO.status === 'sent' && (
                  <>
                    <button
                      className={styles.transitionButton}
                      onClick={handleReceive}
                      disabled={isTransitioning}
                    >
                      Mark as Received
                    </button>
                    <button
                      className={styles.cancelOrderButton}
                      onClick={() => requestCancel(selectedPO)}
                      disabled={isTransitioning}
                    >
                      Cancel Order
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={!!poPendingCancel}
        title="Cancel Purchase Order"
        message={`Are you sure you want to cancel ${poPendingCancel?.poNumber}? This can't be undone.`}
        confirmLabel="Cancel Purchase Order"
        danger
        isLoading={isCancelling}
        onConfirm={confirmCancel}
        onCancel={() => setPoPendingCancel(null)}
      />

      <ConfirmDialog
        isOpen={!!poPendingDelete}
        title="Delete Purchase Order"
        message={`Are you sure you want to delete ${poPendingDelete?.poNumber}? This can't be undone.`}
        confirmLabel="Delete"
        danger
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPoPendingDelete(null)}
      />
    </div>
  );
}
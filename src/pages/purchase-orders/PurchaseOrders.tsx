import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Plus, Eye, X } from 'lucide-react';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import { Drawer } from '../../components/ui/Drawer';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import type { PurchaseOrder, PurchaseOrderStatus, Vendor, Product } from '../../types';
import styles from './PurchaseOrders.module.css';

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

const STATUS_BADGE_VARIANT: Record<PurchaseOrderStatus, 'gray' | 'info' | 'warning' | 'success' | 'danger'> = {
  draft: 'gray',
  sent: 'info',
  confirmed: 'warning',
  received: 'success',
  cancelled: 'danger',
};

const STATUS_LABEL: Record<PurchaseOrderStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  confirmed: 'Confirmed',
  received: 'Received',
  cancelled: 'Cancelled',
};

// Unlike Orders (one PATCH with a status field), each PO transition is
// its own backend action — send() emails the vendor, receive() writes
// StockMovement entries. This maps current status to the single action
// available next, and the endpoint slug it calls.
const NEXT_ACTION: Record<PurchaseOrderStatus, { label: string; endpoint: string } | null> = {
  draft: { label: 'Send to Vendor', endpoint: 'send' },
  sent: { label: 'Confirm Order', endpoint: 'confirm' },
  confirmed: { label: 'Mark as Received', endpoint: 'receive' },
  received: null,
  cancelled: null,
};

interface ItemRow {
  productId: string;
  quantity: string;
  unitCost: string;
}

export default function PurchaseOrders() {
  const { showToast } = useToast();

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // New PO drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [vendorId, setVendorId] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [itemRows, setItemRows] = useState<ItemRow[]>([{ productId: '', quantity: '1', unitCost: '' }]);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Detail drawer
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Cancel confirmation
  const [poPendingCancel, setPoPendingCancel] = useState<PurchaseOrder | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [posRes, vendorsRes, productsRes] = await Promise.all([
        api.get('/purchase-orders/'),
        api.get('/vendors/'),
        api.get('/inventory/products/'),
      ]);
      setPurchaseOrders(extractList<PurchaseOrder>(posRes.data));
      setVendors(extractList<Vendor>(vendorsRes.data));
      setProducts(extractList<Product>(productsRes.data));
    } catch {
      setLoadError('Could not load purchase orders. Please try refreshing the page.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openNewPODrawer() {
    setVendorId('');
    setExpectedDeliveryDate('');
    setNotes('');
    setItemRows([{ productId: '', quantity: '1', unitCost: '' }]);
    setFormError(null);
    setDrawerOpen(true);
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

  // Client-side estimate only — the backend computes the authoritative
  // total_computed from the same quantity/unit_cost values at creation.
  const estimatedTotal = itemRows.reduce((sum, row) => {
    const qty = Number(row.quantity) || 0;
    const cost = Number(row.unitCost) || 0;
    return sum + qty * cost;
  }, 0);

  async function handleCreatePO(e: FormEvent) {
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
        unit_cost: row.unitCost,
      }));

    if (validItems.length === 0) {
      setFormError('Add at least one product with a quantity and unit cost.');
      return;
    }

    setIsSaving(true);
    try {
      const { data } = await api.post('/purchase-orders/', {
        vendor: Number(vendorId),
        expected_delivery_date: expectedDeliveryDate || null,
        notes: notes.trim(),
        items: validItems,
      });
      setPurchaseOrders((prev) => [data, ...prev]);
      showToast(`Purchase order ${data.po_number} created.`);
      setDrawerOpen(false);
    } catch (err) {
      const axiosErr = err as AxiosError;
      setFormError(extractFirstError(axiosErr.response?.data) || 'Could not create purchase order.');
    } finally {
      setIsSaving(false);
    }
  }

  function openDetail(po: PurchaseOrder) {
    setSelectedPO(po);
  }

  async function handleTransition(endpoint: string) {
    if (!selectedPO) return;
    setIsTransitioning(true);
    try {
      const { data } = await api.post(`/purchase-orders/${selectedPO.id}/${endpoint}/`);
      setPurchaseOrders((prev) => prev.map((po) => (po.id === data.id ? data : po)));
      showToast(`Purchase order marked as ${STATUS_LABEL[data.status as PurchaseOrderStatus]}.`);
      setSelectedPO(null);
      // Receiving a PO changes stock — refresh products in the background
      // so the "New PO" item rows reflect updated stock next time it opens.
      if (endpoint === 'receive') {
        api.get('/inventory/products/').then((res) => setProducts(extractList<Product>(res.data)));
      }
    } catch {
      showToast('Could not update purchase order.', 'error');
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
      showToast(`Purchase order ${data.po_number} cancelled.`);
      setPoPendingCancel(null);
      setSelectedPO(null);
    } catch {
      showToast('Could not cancel purchase order.', 'error');
    } finally {
      setIsCancelling(false);
    }
  }

  if (isLoading) {
    return <div className={styles.page}>Loading purchase orders...</div>;
  }

  if (loadError) {
    return <div className={styles.page}>{loadError}</div>;
  }

  const nextAction = selectedPO ? NEXT_ACTION[selectedPO.status] : null;
  const canCancel = selectedPO && selectedPO.status !== 'received' && selectedPO.status !== 'cancelled';

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <h1 className={styles.title}>Purchase Orders</h1>
        <button className={styles.addButton} onClick={openNewPODrawer}>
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
                  <td className={styles.poNumber}>{po.po_number}</td>
                  <td>{po.vendor_name}</td>
                  <td>PKR {po.total_computed}</td>
                  <td>
                    <Badge variant={STATUS_BADGE_VARIANT[po.status]}>{STATUS_LABEL[po.status]}</Badge>
                  </td>
                  <td>{new Date(po.created_at).toLocaleDateString()}</td>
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

      {/* New Purchase Order Drawer */}
      <Drawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} title="New Purchase Order">
        <form onSubmit={handleCreatePO}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Vendor<span className="required-mark">*</span>
            </label>
            <select
              className={styles.formInput}
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              required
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

            {itemRows.map((row, index) => (
              <div key={index} className={styles.itemRow}>
                <select
                  className={styles.itemSelect}
                  value={row.productId}
                  onChange={(e) => updateItemRow(index, 'productId', e.target.value)}
                >
                  <option value="">Select product</option>
                  {products.map((p) => (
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

            <button type="button" className={styles.addItemButton} onClick={addItemRow}>
              <Plus size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> Add Item
            </button>

            <div className={styles.estimatedTotal}>
              <span>Estimated Total</span>
              <span>PKR {estimatedTotal.toFixed(2)}</span>
            </div>
          </div>

          {formError && <div className={styles.errorText}>{formError}</div>}

          <button type="submit" className={styles.submitButton} disabled={isSaving}>
            {isSaving ? 'Creating...' : 'Create Purchase Order'}
          </button>
        </form>
      </Drawer>

      {/* Purchase Order Detail Drawer */}
      <Drawer
        isOpen={!!selectedPO}
        onClose={() => setSelectedPO(null)}
        title={selectedPO ? `Purchase Order ${selectedPO.po_number}` : ''}
      >
        {selectedPO && (
          <>
            <div className={styles.detailMeta}>
              <div>
                <div className={styles.detailField}>Vendor</div>
                <div className={styles.detailValue}>{selectedPO.vendor_name}</div>
              </div>
              <Badge variant={STATUS_BADGE_VARIANT[selectedPO.status]}>
                {STATUS_LABEL[selectedPO.status]}
              </Badge>
            </div>

            {selectedPO.notes && (
              <div className={styles.notesBlock}>{selectedPO.notes}</div>
            )}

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
                    <td>{item.product_name}</td>
                    <td>{item.quantity}</td>
                    <td>PKR {item.unit_cost}</td>
                    <td>PKR {item.subtotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className={styles.detailTotal}>
              <span>Total</span>
              <span>PKR {selectedPO.total_computed}</span>
            </div>

            <div className={styles.transitionActions}>
              {nextAction && (
                <button
                  className={styles.transitionButton}
                  onClick={() => handleTransition(nextAction.endpoint)}
                  disabled={isTransitioning}
                >
                  {nextAction.label}
                </button>
              )}
              {canCancel && (
                <button
                  className={styles.cancelOrderButton}
                  onClick={() => requestCancel(selectedPO)}
                  disabled={isTransitioning}
                >
                  Cancel Purchase Order
                </button>
              )}
            </div>
          </>
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={!!poPendingCancel}
        title="Cancel Purchase Order"
        message={`Are you sure you want to cancel ${poPendingCancel?.po_number}? This can't be undone.`}
        confirmLabel="Cancel Purchase Order"
        danger
        isLoading={isCancelling}
        onConfirm={confirmCancel}
        onCancel={() => setPoPendingCancel(null)}
      />
    </div>
  );
}
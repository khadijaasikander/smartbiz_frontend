import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Plus, Eye, X } from 'lucide-react';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import { Drawer } from '../../components/ui/Drawer';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import type { Order, OrderStatus, Product } from '../../types';
import styles from './Orders.module.css';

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

const STATUS_BADGE_VARIANT: Record<OrderStatus, 'gray' | 'info' | 'warning' | 'success' | 'danger'> = {
  pending: 'gray',
  confirmed: 'info',
  processing: 'warning',
  completed: 'success',
  cancelled: 'danger',
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

// The forward path an order takes — used to render the "Mark as X"
// button. null means it's a terminal state (nothing comes after).
const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  pending: 'confirmed',
  confirmed: 'processing',
  processing: 'completed',
  completed: null,
  cancelled: null,
};

interface ItemRow {
  productId: string;
  quantity: string;
}

export default function Orders() {
  const { showToast } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // New Order drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [itemRows, setItemRows] = useState<ItemRow[]>([{ productId: '', quantity: '1' }]);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Detail drawer
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Cancel confirmation
  const [orderPendingCancel, setOrderPendingCancel] = useState<Order | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [ordersRes, productsRes] = await Promise.all([
        api.get('/orders/orders/'),
        api.get('/inventory/products/'),
      ]);
      setOrders(extractList<Order>(ordersRes.data));
      setProducts(extractList<Product>(productsRes.data));
    } catch {
      setLoadError('Could not load orders. Please try refreshing the page.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openNewOrderDrawer() {
    setCustomerName('');
    setCustomerEmail('');
    setItemRows([{ productId: '', quantity: '1' }]);
    setFormError(null);
    setDrawerOpen(true);
  }

  function addItemRow() {
    setItemRows((prev) => [...prev, { productId: '', quantity: '1' }]);
  }

  function removeItemRow(index: number) {
    setItemRows((prev) => prev.filter((_, i) => i !== index));
  }

  function updateItemRow(index: number, field: keyof ItemRow, value: string) {
    setItemRows((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  // Client-side estimate only — the backend computes the authoritative
  // total using the real sell_price at the moment of creation. This is
  // just for the person creating the order to see a running estimate.
  const estimatedTotal = itemRows.reduce((sum, row) => {
    const product = products.find((p) => String(p.id) === row.productId);
    const qty = Number(row.quantity) || 0;
    if (!product) return sum;
    return sum + Number(product.sell_price) * qty;
  }, 0);

  async function handleCreateOrder(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const validItems = itemRows
      .filter((row) => row.productId && Number(row.quantity) > 0)
      .map((row) => ({ product: Number(row.productId), quantity: Number(row.quantity) }));

    if (validItems.length === 0) {
      setFormError('Add at least one product with a quantity.');
      return;
    }

    setIsSaving(true);
    try {
      const { data } = await api.post('/orders/orders/', {
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim(),
        items: validItems,
      });
      setOrders((prev) => [data, ...prev]);
      showToast(`Order ${data.order_number} created.`);
      setDrawerOpen(false);
      // Refresh products in the background so stock counts shown next
      // time the drawer opens reflect what was just sold.
      api.get('/inventory/products/').then((res) => setProducts(extractList<Product>(res.data)));
    } catch (err) {
      const axiosErr = err as AxiosError;
      setFormError(extractFirstError(axiosErr.response?.data) || 'Could not create order.');
    } finally {
      setIsSaving(false);
    }
  }

  function openDetail(order: Order) {
    setSelectedOrder(order);
  }

  async function handleStatusChange(newStatus: OrderStatus) {
    if (!selectedOrder) return;
    setIsUpdatingStatus(true);
    try {
      const { data } = await api.patch(`/orders/orders/${selectedOrder.id}/`, { status: newStatus });
      setOrders((prev) => prev.map((o) => (o.id === data.id ? data : o)));
      setSelectedOrder(data);
      showToast(`Order marked as ${STATUS_LABEL[newStatus as OrderStatus]}.`);
    } catch {
      showToast('Could not update order status.', 'error');
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  function requestCancel(order: Order) {
    setOrderPendingCancel(order);
  }

  async function confirmCancel() {
    if (!orderPendingCancel) return;
    setIsCancelling(true);
    try {
      const { data } = await api.patch(`/orders/orders/${orderPendingCancel.id}/`, {
        status: 'cancelled',
      });
      setOrders((prev) => prev.map((o) => (o.id === data.id ? data : o)));
      if (selectedOrder?.id === data.id) setSelectedOrder(data);
      showToast(`Order ${data.order_number} cancelled.`);
      setOrderPendingCancel(null);
    } catch {
      showToast('Could not cancel order.', 'error');
    } finally {
      setIsCancelling(false);
    }
  }

  if (isLoading) {
    return <div className={styles.page}>Loading orders...</div>;
  }

  if (loadError) {
    return <div className={styles.page}>{loadError}</div>;
  }

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <h1 className={styles.title}>Orders</h1>
        <button className={styles.addButton} onClick={openNewOrderDrawer}>
          <Plus size={16} /> New Order
        </button>
      </div>

      {orders.length === 0 ? (
        <div className={styles.emptyState}>
          No orders yet. Click "New Order" to create your first one.
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Status</th>
                <th>Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className={styles.orderNumber}>{order.order_number}</td>
                  <td>{order.customer_name || 'Walk-in'}</td>
                  <td>PKR {order.total_computed}</td>
                  <td>
                    <Badge variant={STATUS_BADGE_VARIANT[order.status]}>
                      {STATUS_LABEL[order.status]}
                    </Badge>
                  </td>
                  <td>{new Date(order.created_at).toLocaleDateString()}</td>
                  <td>
                    <button className={styles.viewButton} onClick={() => openDetail(order)}>
                      <Eye size={14} /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Order Drawer */}
      <Drawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} title="New Order">
        <form onSubmit={handleCreateOrder}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>Customer Name (optional)</label>
            <input
              className={styles.formInput}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Walk-in"
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Customer Email (optional)</label>
            <input
              className={styles.formInput}
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="customer@example.com"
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
                      {p.name} ({p.current_stock_cached} in stock)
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
            {isSaving ? 'Creating order...' : 'Create Order'}
          </button>
        </form>
      </Drawer>

      {/* Order Detail Drawer */}
      <Drawer
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order ${selectedOrder.order_number}` : ''}
      >
        {selectedOrder && (
          <>
            <div className={styles.detailMeta}>
              <div>
                <div className={styles.detailField}>Customer</div>
                <div className={styles.detailValue}>
                  {selectedOrder.customer_name || 'Walk-in'}
                </div>
              </div>
              <Badge variant={STATUS_BADGE_VARIANT[selectedOrder.status]}>
                {STATUS_LABEL[selectedOrder.status]}
              </Badge>
            </div>

            <table className={styles.itemsTable}>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {selectedOrder.items?.map((item) => (
                  <tr key={item.id}>
                    <td>{item.product_name}</td>
                    <td>{item.quantity}</td>
                    <td>PKR {item.unit_price}</td>
                    <td>PKR {item.subtotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className={styles.detailTotal}>
              <span>Total</span>
              <span>PKR {selectedOrder.total_computed}</span>
            </div>

            <div className={styles.transitionActions}>
              {NEXT_STATUS[selectedOrder.status] && (
                <button
                  className={styles.transitionButton}
                  onClick={() => handleStatusChange(NEXT_STATUS[selectedOrder.status]!)}
                  disabled={isUpdatingStatus}
                >
                  Mark as {STATUS_LABEL[NEXT_STATUS[selectedOrder.status]!]}
                </button>
              )}
              {selectedOrder.status !== 'completed' && selectedOrder.status !== 'cancelled' && (
                <button
                  className={styles.cancelOrderButton}
                  onClick={() => requestCancel(selectedOrder)}
                  disabled={isUpdatingStatus}
                >
                  Cancel Order
                </button>
              )}
            </div>
          </>
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={!!orderPendingCancel}
        title="Cancel Order"
        message={`Are you sure you want to cancel order ${orderPendingCancel?.order_number}? This can't be undone.`}
        confirmLabel="Cancel Order"
        danger
        isLoading={isCancelling}
        onConfirm={confirmCancel}
        onCancel={() => setOrderPendingCancel(null)}
      />
    </div>
  );
}
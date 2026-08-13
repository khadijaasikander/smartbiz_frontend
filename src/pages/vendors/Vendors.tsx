import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';import { Plus, Pencil, Trash2, Star, Mail, Phone, MapPin, Tag, ShoppingCart } from 'lucide-react';
import { AxiosError } from 'axios';
import { api } from '../../services/api';
import { Drawer } from '../../components/ui/Drawer';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import type { Vendor, VendorProduct, Product } from '../../types';
import styles from './Vendors.module.css';
import { SkeletonTableRow } from '../../components/ui/Skeleton';
function extractList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && 'results' in data) {
    return (data as { results: T[] }).results;
  }
  return [];
}

const COUNTRY_CODES = [
  { code: '+971', label: 'UAE +971' },
  { code: '+92', label: 'Pakistan +92' },
  { code: '+91', label: 'India +91' },
  { code: '+44', label: 'UK +44' },
  { code: '+1', label: 'US/CA +1' },
];

interface VendorFormState {
  name: string;
  contactPerson: string;
  email: string;
  address: string;
}

const EMPTY_VENDOR_FORM: VendorFormState = {
  name: '',
  contactPerson: '',
  email: '',
  address: '',
};

interface VpFormState {
  product: string;
  supplyPrice: string;
  leadTimeDays: string;
  isPreferred: boolean;
}

const EMPTY_VP_FORM: VpFormState = {
  product: '',
  supplyPrice: '',
  leadTimeDays: '',
  isPreferred: false,
};

export default function Vendors() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  // Backend already blocks employee-tier writes here (IsAdmin on
  // VendorViewSet's non-GET actions) — disabling the button too just
  // avoids a confusing 403 after filling out the whole form.
  const canManage = user?.role === 'owner' || user?.role === 'admin';

  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [form, setForm] = useState<VendorFormState>(EMPTY_VENDOR_FORM);
  const [phoneCountryCode, setPhoneCountryCode] = useState('+92');
  const [phoneLocalNumber, setPhoneLocalNumber] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [vendorProducts, setVendorProducts] = useState<VendorProduct[]>([]);
  const [isLoadingVp, setIsLoadingVp] = useState(false);
  const [vpForm, setVpForm] = useState<VpFormState>(EMPTY_VP_FORM);
  const [isSavingVp, setIsSavingVp] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<Vendor | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [vendorsRes, productsRes] = await Promise.all([
        api.get('/vendors/'),
        api.get('/inventory/products/'),
      ]);
      setVendors(extractList<Vendor>(vendorsRes.data));
      setProducts(extractList<Product>(productsRes.data));
    } catch {
      setLoadError('Could not load vendors. Please try refreshing the page.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openAddDrawer() {
    setEditingVendor(null);
    setForm(EMPTY_VENDOR_FORM);
    setPhoneCountryCode('+92');
    setPhoneLocalNumber('');
    setFormError(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(vendor: Vendor) {
    setEditingVendor(vendor);
    setForm({
      name: vendor.name,
      contactPerson: vendor.contactPerson,
      email: vendor.email,
      address: vendor.address,
    });

    const matchedCode = COUNTRY_CODES.find((c) => vendor.phone.startsWith(c.code));
    if (matchedCode) {
      setPhoneCountryCode(matchedCode.code);
      setPhoneLocalNumber(vendor.phone.slice(matchedCode.code.length).trim());
    } else {
      setPhoneCountryCode('+92');
      setPhoneLocalNumber(vendor.phone);
    }

    setFormError(null);
    setDrawerOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim()) {
      setFormError('Vendor name is required.');
      return;
    }

    if (!phoneLocalNumber.trim()) {
      setFormError('Phone number is required.');
      return;
    }

    setIsSaving(true);
    const payload = {
      ...form,
      phone: `${phoneCountryCode}${phoneLocalNumber.trim()}`,
    };
    try {
      if (editingVendor) {
        const { data } = await api.patch(`/vendors/${editingVendor.id}/`, payload);
        setVendors((prev) => prev.map((v) => (v.id === data.id ? data : v)));
        showToast(`"${data.name}" updated.`);
      } else {
        const { data } = await api.post('/vendors/', payload);
        setVendors((prev) => [data, ...prev]);
        showToast(`"${data.name}" added.`);
      }
      setDrawerOpen(false);
    } catch (err) {
      const axiosErr = err as AxiosError<Record<string, string[]>>;
      const data = axiosErr.response?.data;
      const firstError = data ? Object.values(data)[0]?.[0] : null;
      setFormError(firstError || 'Could not save vendor. Please check the fields.');
    } finally {
      setIsSaving(false);
    }
  }

  async function fetchVendorProducts(vendorId: number) {
    setIsLoadingVp(true);
    try {
      const { data } = await api.get(`/vendor-products/?vendor=${vendorId}`);
      setVendorProducts(extractList<VendorProduct>(data));
    } catch {
      showToast('Could not load price list.', 'error');
    } finally {
      setIsLoadingVp(false);
    }
  }

  function openDetailDrawer(vendor: Vendor) {
    setSelectedVendor(vendor);
    setVpForm(EMPTY_VP_FORM);
    fetchVendorProducts(vendor.id);
  }

  async function handleAddVendorProduct(e: FormEvent) {
    e.preventDefault();
    if (!selectedVendor) return;

    if (!vpForm.product || !vpForm.supplyPrice) {
      showToast('Select a product and enter a supply price.', 'error');
      return;
    }

    setIsSavingVp(true);
    try {
      const { data } = await api.post('/vendor-products/', {
        vendor: selectedVendor.id,
        product: Number(vpForm.product),
        supplyPrice: vpForm.supplyPrice,
        leadTimeDays: Number(vpForm.leadTimeDays) || 7,
        isPreferred: vpForm.isPreferred,
      });
      setVendorProducts((prev) => [...prev, data]);
      setVpForm(EMPTY_VP_FORM);
      showToast('Added to price list.');
    } catch (err) {
      const axiosErr = err as AxiosError<Record<string, string[]>>;
      const firstError = axiosErr.response?.data
        ? Object.values(axiosErr.response.data)[0]?.[0]
        : null;
      showToast(firstError || 'Could not add product to price list.', 'error');
    } finally {
      setIsSavingVp(false);
    }
  }

  async function handleRemoveVendorProduct(vp: VendorProduct) {
    try {
      await api.delete(`/vendor-products/${vp.id}/`);
      setVendorProducts((prev) => prev.filter((item) => item.id !== vp.id));
      showToast('Removed from price list.');
    } catch {
      showToast('Could not remove this item.', 'error');
    }
  }

  function handleCreatePoFromRow(vp: VendorProduct) {
    // Only IDs travel in the URL — PurchaseOrders.tsx re-resolves the
    // actual vendor/product/price from its own freshly-loaded data,
    // never trusting a name or price carried in a query param.
    navigate(`/purchase-orders?vendorId=${vp.vendor}&productId=${vp.product}`);
  }

  function requestDelete(vendor: Vendor) {
    setPendingDelete(vendor);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await api.delete(`/vendors/${pendingDelete.id}/`);
      setVendors((prev) => prev.filter((v) => v.id !== pendingDelete.id));
      showToast(`"${pendingDelete.name}" deleted.`);
      setPendingDelete(null);
    } catch (err) {
      const axiosErr = err as AxiosError<{ detail?: string }>;
      const message =
        axiosErr.response?.status === 409 || axiosErr.response?.status === 400
          ? axiosErr.response.data?.detail || "This vendor has purchase order history and can't be deleted."
          : 'Could not delete vendor.';
      showToast(message, 'error');
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>Vendors</h1>
        </div>
        <SkeletonTableRow columns={5} />
        <SkeletonTableRow columns={5} />
        <SkeletonTableRow columns={5} />
      </div>
    );
  }
  if (loadError) {
    return <div className={styles.page}>{loadError}</div>;
  }

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <h1 className={styles.title}>Vendors</h1>
        <button
          className={styles.addButton}
          onClick={openAddDrawer}
          disabled={!canManage}
          title={!canManage ? 'Only owners and admins can add vendors' : undefined}
          style={{ opacity: canManage ? 1 : 0.5, cursor: canManage ? 'pointer' : 'not-allowed' }}
        >
          <Plus size={16} /> Add Vendor
        </button>
      </div>

      {vendors.length === 0 ? (
        <div className={styles.emptyState}>
          No vendors yet. Click "Add Vendor" to add your first supplier.
        </div>
      ) : (
        <div className={styles.grid}>
          {vendors.map((vendor) => (
            <div key={vendor.id} className={styles.card} onClick={() => openDetailDrawer(vendor)}>
              <div className={styles.cardHeader}>
                <div className={styles.vendorName}>{vendor.name}</div>
                <div className={styles.cardActions} onClick={(e) => e.stopPropagation()}>
                  <button className={styles.iconButton} onClick={() => openEditDrawer(vendor)}>
                    <Pencil size={14} />
                  </button>
                  <button className={styles.iconButton} onClick={() => requestDelete(vendor)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {vendor.contactPerson && <div className={styles.contactPerson}>{vendor.contactPerson}</div>}

              <div className={styles.metaColumn}>
                {vendor.email && (
                  <span className={styles.metaRow}><Mail size={13} /> {vendor.email}</span>
                )}
                {vendor.phone && (
                  <span className={styles.metaRow}><Phone size={13} /> {vendor.phone}</span>
                )}
                {vendor.address && (
                  <span className={styles.metaRow}><MapPin size={13} /> {vendor.address}</span>
                )}
              </div>

              <button
                className={styles.priceListButton}
                onClick={(e) => {
                  e.stopPropagation();
                  openDetailDrawer(vendor);
                }}
              >
                <Tag size={14} /> Manage Products
              </button>
            </div>
          ))}
        </div>
      )}

      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingVendor ? 'Edit Vendor' : 'Add Vendor'}
      >
        <form onSubmit={handleSubmit}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Vendor Name<span className="required-mark">*</span>
            </label>
            <input
              className={styles.formInput}
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Karachi Coffee Traders"
              required
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Contact Person<span className="required-mark">*</span>
            </label>
            <input
              className={styles.formInput}
              value={form.contactPerson}
              onChange={(e) => setForm((prev) => ({ ...prev, contactPerson: e.target.value }))}
              required
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Email</label>
            <input
              className={styles.formInput}
              type="email"
              value={form.email}
              onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Phone<span className="required-mark">*</span>
            </label>
            <div className={styles.phoneInputRow}>
              <select
                className={styles.phoneCodeSelect}
                value={phoneCountryCode}
                onChange={(e) => setPhoneCountryCode(e.target.value)}
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                className={styles.formInput}
                value={phoneLocalNumber}
                onChange={(e) => setPhoneLocalNumber(e.target.value)}
                placeholder="3001234567"
                required
              />
            </div>
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Address<span className="required-mark">*</span>
            </label>
            <input
              className={styles.formInput}
              value={form.address}
              onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
              required
            />
          </div>

          {formError && <div className={styles.errorText}>{formError}</div>}

          <button type="submit" className={styles.submitButton} disabled={isSaving}>
            {isSaving ? 'Saving...' : editingVendor ? 'Save Changes' : 'Add Vendor'}
          </button>
        </form>
      </Drawer>

      <Drawer
        isOpen={!!selectedVendor}
        onClose={() => setSelectedVendor(null)}
        title={selectedVendor?.name ?? ''}
      >
        {selectedVendor && (
          <div>
            <div className={styles.detailSection}>
              <div className={styles.sectionTitle}>Contact</div>
              <div>{selectedVendor.contactPerson || '—'}</div>
              <div>{selectedVendor.email || '—'}</div>
              <div>{selectedVendor.phone || '—'}</div>
              <div>{selectedVendor.address || '—'}</div>
            </div>

            <div className={styles.detailSection}>
              <div className={styles.sectionTitle}>Products & Pricing</div>

              {isLoadingVp && <div className={styles.muted}>Loading...</div>}

              {!isLoadingVp && vendorProducts.length === 0 && (
                <div className={styles.muted}>No products linked yet. Add one below.</div>
              )}

              {!isLoadingVp &&
                vendorProducts.map((vp) => (
                  <div key={vp.id} className={styles.vpRow}>
                    <div>
                      <strong>{vp.productName}</strong>
                      {vp.isPreferred && (
                        <span className={styles.preferredTag}>
                          <Star size={11} /> Preferred
                        </span>
                      )}
                      <div className={styles.muted}>
                        PKR {vp.supplyPrice} · {vp.leadTimeDays} day lead time
                      </div>
                    </div>
                    <div className={styles.vpRowActions}>
                      {canManage && (
                        <button
                          className={styles.createPoButton}
                          onClick={() => handleCreatePoFromRow(vp)}
                          title="Create a purchase order for this product"
                        >
                          <ShoppingCart size={13} /> Create PO
                        </button>
                      )}
                      {canManage && (
                        <button className={styles.iconButton} onClick={() => handleRemoveVendorProduct(vp)}>
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

              <form onSubmit={handleAddVendorProduct} className={styles.vpForm}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>
                    Product<span className="required-mark">*</span>
                  </label>
                  <select
                    className={styles.formInput}
                    value={vpForm.product}
                    onChange={(e) => setVpForm((prev) => ({ ...prev, product: e.target.value }))}
                    required
                  >
                    <option value="">Select a product...</option>
                    {products.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>
                    Supply Price (PKR)<span className="required-mark">*</span>
                  </label>
                  <input
                    className={styles.formInput}
                    type="number"
                    step="0.01"
                    placeholder="e.g. 450.00"
                    value={vpForm.supplyPrice}
                    onChange={(e) => setVpForm((prev) => ({ ...prev, supplyPrice: e.target.value }))}
                    required
                  />
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>Lead Time (days)</label>
                  <input
                    className={styles.formInput}
                    type="number"
                    placeholder="e.g. 7"
                    value={vpForm.leadTimeDays}
                    onChange={(e) => setVpForm((prev) => ({ ...prev, leadTimeDays: e.target.value }))}
                  />
                </div>

                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={vpForm.isPreferred}
                    onChange={(e) => setVpForm((prev) => ({ ...prev, isPreferred: e.target.checked }))}
                  />
                  Preferred supplier for this product
                </label>
                <button type="submit" className={styles.submitButton} disabled={isSavingVp}>
                  {isSavingVp ? 'Adding...' : 'Add to Price List'}
                </button>
              </form>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={!!pendingDelete}
        title="Delete Vendor"
        message={`Are you sure you want to delete "${pendingDelete?.name}"? This can't be undone.`}
        confirmLabel="Delete"
        danger
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
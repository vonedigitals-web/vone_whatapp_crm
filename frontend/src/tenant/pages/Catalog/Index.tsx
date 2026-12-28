import { useState, useEffect } from 'react';
import { tenantWebApi } from '@/shared/utils/api';
import FeaturePaywall from '@/tenant/components/FeaturePaywall';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Badge } from '@/shared/components/ui/Badge';
import { Modal } from '@/shared/components/ui/Modal';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { formatCurrency, formatDateTime } from '@/shared/utils/formatters';

interface Product {
  id: number;
  name: string;
  description?: string;
  price: number;
  currency: string;
  image_url?: string;
  meta_catalog_product_id?: string;
  is_available: boolean;
  created_at: string;
}

interface OrderItem {
  id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  product?: Product;
}

interface Order {
  id: number;
  contact?: { id: number; name?: string; phone: string; email?: string };
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  total_amount: number;
  currency: string;
  items: OrderItem[];
  created_at: string;
}

export default function Catalog() {
  const [activeTab, setActiveTab] = useState<'products' | 'orders'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter
  const [search, setSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  // Product Modal
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: '',
    currency: 'INR',
    image_url: '',
    meta_catalog_product_id: '',
    is_available: true,
  });
  const [savingProduct, setSavingProduct] = useState(false);
  const [syncingMeta, setSyncingMeta] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  // Order Detail Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await tenantWebApi.get<any>('/products', { params: { search } });
      const raw = res.data;
      const list = Array.isArray(raw) ? raw : (raw?.data || []);
      setProducts(list);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await tenantWebApi.get<any>('/orders', { params: { status: orderStatusFilter } });
      const raw = res.data;
      const list = Array.isArray(raw) ? raw : (raw?.data || []);
      setOrders(list);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'products') {
      fetchProducts();
    } else {
      fetchOrders();
    }
  }, [activeTab, search, orderStatusFilter]);

  const handleOpenCreateProduct = () => {
    setEditingProduct(null);
    setProductForm({
      name: '',
      description: '',
      price: '',
      currency: 'INR',
      image_url: '',
      meta_catalog_product_id: '',
      is_available: true,
    });
    setShowProductModal(true);
  };

  const handleEditProduct = (p: Product) => {
    setEditingProduct(p);
    setProductForm({
      name: p.name,
      description: p.description || '',
      price: String(p.price),
      currency: p.currency || 'INR',
      image_url: p.image_url || '',
      meta_catalog_product_id: p.meta_catalog_product_id || '',
      is_available: p.is_available,
    });
    setShowProductModal(true);
  };

  const handleSaveProduct = async () => {
    if (!productForm.name || !productForm.price) return;
    setSavingProduct(true);
    try {
      if (editingProduct) {
        await tenantWebApi.put(`/products/${editingProduct.id}`, {
          ...productForm,
          price: parseFloat(productForm.price),
        });
      } else {
        await tenantWebApi.post('/products', {
          ...productForm,
          price: parseFloat(productForm.price),
        });
      }
      setShowProductModal(false);
      fetchProducts();
    } catch {
      //
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      await tenantWebApi.delete(`/products/${id}`);
      fetchProducts();
    } catch {
      //
    }
  };

  const handleSyncMeta = async () => {
    setSyncingMeta(true);
    setSyncMsg('');
    try {
      const res = await tenantWebApi.post<any>('/products/sync-meta-catalog');
      setSyncMsg(res.data?.message || 'Meta Catalog synced!');
      setTimeout(() => setSyncMsg(''), 4000);
      fetchProducts();
    } catch {
      setSyncMsg('Failed to sync Meta Catalog.');
    } finally {
      setSyncingMeta(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    try {
      await tenantWebApi.patch(`/orders/${orderId}/status`, { status });
      fetchOrders();
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder({ ...selectedOrder, status: status as any });
      }
    } catch {
      //
    }
  };

  const getOrderStatusBadge = (st: string) => {
    switch (st) {
      case 'confirmed': return <Badge color="blue">CONFIRMED</Badge>;
      case 'shipped': return <Badge color="purple">SHIPPED</Badge>;
      case 'delivered': return <Badge color="green">DELIVERED</Badge>;
      case 'cancelled': return <Badge color="red">CANCELLED</Badge>;
      default: return <Badge color="yellow">PENDING</Badge>;
    }
  };

  return (
    <FeaturePaywall
      featureName="Commerce Product Catalog"
      featureIcon="🛍️"
      featureDescription="Manage product catalogs and process WhatsApp in-chat cart orders directly inside CRM."
      minPlan="professional"
    >
      <div className="w-full space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">WhatsApp Catalog & Orders</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Manage your WhatsApp Commerce product catalog and receive in-chat cart orders directly
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeTab === 'products' && (
              <>
                <Button size="sm" variant="secondary" onClick={handleSyncMeta} disabled={syncingMeta}>
                  {syncingMeta ? 'Syncing...' : '🔄 Sync Meta Catalog'}
                </Button>
                <Button size="sm" onClick={handleOpenCreateProduct}>
                  + Add Product
                </Button>
              </>
            )}
          </div>
        </div>

        {syncMsg && (
          <div className="p-3 bg-red-950/40 border border-red-800/80 text-red-300 text-xs font-semibold rounded-xl">
            {syncMsg}
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-slate-800">
          <button
            onClick={() => setActiveTab('products')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'products'
                ? 'border-red-500 text-red-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            📦 Product Catalog ({products.length})
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-all ${
              activeTab === 'orders'
                ? 'border-red-500 text-red-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            🛒 Customer Orders ({orders.length})
          </button>
        </div>

        {/* Products Tab View */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center gap-4">
              <input
                type="text"
                placeholder="Search products by title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 px-3 py-1.5 w-64 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
              />
            </div>

            {loading ? (
              <div className="flex justify-center py-24"><Spinner size="lg" /></div>
            ) : products.length === 0 ? (
              <EmptyState
                title="No products found"
                description="Click '+ Add Product' to list items in your WhatsApp business catalog."
                action={<Button size="sm" onClick={handleOpenCreateProduct}>+ Add Product</Button>}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {products.map((p) => (
                  <Card key={p.id} className="flex flex-col justify-between overflow-hidden group">
                    <div>
                      {p.image_url ? (
                        <img src={p.image_url} alt={p.name} className="h-40 w-full object-cover rounded-lg mb-3" />
                      ) : (
                        <div className="h-40 w-full bg-slate-800 rounded-lg mb-3 flex items-center justify-center text-3xl text-slate-400">
                          📦
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <h3 className="font-bold text-slate-100 text-sm truncate">{p.name}</h3>
                        <span className={`h-2 w-2 rounded-full ${p.is_available ? 'bg-emerald-500' : 'bg-slate-600'}`} />
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2 mb-2">{p.description || 'No description provided.'}</p>
                      <div className="text-sm font-extrabold text-red-400">
                        {p.currency} {formatCurrency(p.price)}
                      </div>
                    </div>

                    <div className="mt-4 pt-2 border-t border-slate-800 flex justify-end gap-2 text-xs">
                      <button onClick={() => handleEditProduct(p)} className="text-slate-300 hover:text-red-400 font-semibold transition">
                        Edit
                      </button>
                      <button onClick={() => handleDeleteProduct(p.id)} className="text-rose-400 hover:underline font-semibold transition">
                        Delete
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Orders Tab View */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {['all', 'pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].map((st) => (
                <button
                  key={st}
                  onClick={() => setOrderStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                    orderStatusFilter === st
                      ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="flex justify-center py-24"><Spinner size="lg" /></div>
            ) : orders.length === 0 ? (
              <EmptyState
                title="No customer orders yet"
                description="Orders submitted by customers through WhatsApp will show up here automatically."
              />
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-950 text-slate-300 font-semibold border-b border-slate-800">
                    <tr>
                      <th className="p-3">Order #</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Total Amount</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Date</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {orders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-800/50 transition">
                        <td className="p-3 font-mono font-bold text-red-400">#{o.id}</td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-200">{o.contact?.name || o.contact?.phone || 'Customer'}</div>
                          <div className="text-[11px] text-slate-500">{o.contact?.phone}</div>
                        </td>
                        <td className="p-3 font-bold text-slate-100">
                          {o.currency} {formatCurrency(o.total_amount)}
                        </td>
                        <td className="p-3">{getOrderStatusBadge(o.status)}</td>
                        <td className="p-3 text-slate-400">{formatDateTime(o.created_at)}</td>
                        <td className="p-3 text-right">
                          <Button size="sm" variant="outline" onClick={() => setSelectedOrder(o)}>
                            View Order
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Product Create/Edit Modal */}
        <Modal
          open={showProductModal}
          onClose={() => setShowProductModal(false)}
          title={editingProduct ? 'Edit Product' : 'Add New Product'}
        >
          <div className="space-y-3">
            <Input
              label="Product Title *"
              value={productForm.name}
              onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
              placeholder="e.g. Leather Wallet"
            />
            <Input
              label="SKU / Retailer ID *"
              value={productForm.meta_catalog_product_id}
              onChange={(e) => setProductForm({ ...productForm, meta_catalog_product_id: e.target.value })}
              placeholder="e.g. SKU-1001"
              hint="Unique identifier used by Meta Catalog"
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Price *"
                type="number"
                step="0.01"
                value={productForm.price}
                onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                placeholder="999.00"
              />
              <Input
                label="Currency"
                value={productForm.currency}
                onChange={(e) => setProductForm({ ...productForm, currency: e.target.value })}
                placeholder="INR"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Description</label>
              <textarea
                value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                rows={3}
                className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500 p-2 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                placeholder="Product description for WhatsApp shoppers..."
              />
            </div>
            <Input
              label="Public Image URL"
              value={productForm.image_url}
              onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })}
              placeholder="https://example.com/item.jpg"
              hint="Must be HTTPS and publicly accessible by WhatsApp"
            />
            <div className="flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                id="is_available"
                checked={productForm.is_available}
                onChange={(e) => setProductForm({ ...productForm, is_available: e.target.checked })}
                className="rounded border-slate-700 bg-slate-950 text-red-600 focus:ring-red-500"
              />
              <label htmlFor="is_available" className="text-xs font-semibold text-slate-300 cursor-pointer">
                Product is Available for purchase on WhatsApp
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
              <Button variant="secondary" onClick={() => setShowProductModal(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveProduct} disabled={savingProduct}>
                {savingProduct ? 'Saving...' : 'Save Product'}
              </Button>
            </div>
          </div>
        </Modal>

        {/* Order Detail Modal */}
        <Modal
          open={Boolean(selectedOrder)}
          onClose={() => setSelectedOrder(null)}
          title={`Order Details #${selectedOrder?.id}`}
        >
          {selectedOrder && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg flex justify-between items-center text-xs">
                <div>
                  <div className="font-bold text-slate-100">{selectedOrder.contact?.name || 'Customer'}</div>
                  <div className="text-slate-400">{selectedOrder.contact?.phone}</div>
                </div>
                <div>{getOrderStatusBadge(selectedOrder.status)}</div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Cart Items</h4>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedOrder.items?.map((it) => (
                    <div key={it.id} className="flex justify-between items-center p-2 bg-slate-950 border border-slate-800 rounded-lg text-xs">
                      <div>
                        <div className="font-semibold text-slate-200">{it.product_name}</div>
                        <div className="text-[11px] text-slate-400">Qty: {it.quantity} × {selectedOrder.currency} {formatCurrency(it.unit_price)}</div>
                      </div>
                      <div className="font-bold text-slate-100">
                        {selectedOrder.currency} {formatCurrency(it.quantity * it.unit_price)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-800 text-sm font-bold text-slate-100">
                <span>Total Amount:</span>
                <span>{selectedOrder.currency} {formatCurrency(selectedOrder.total_amount)}</span>
              </div>

              <div className="pt-2 border-t border-slate-800">
                <label className="text-xs font-semibold text-slate-300 block mb-1">Update Status</label>
                <div className="flex flex-wrap gap-1.5">
                  {['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].map((st) => (
                    <button
                      key={st}
                      onClick={() => handleUpdateOrderStatus(selectedOrder.id, st)}
                      className={`px-2.5 py-1 rounded text-xs font-bold capitalize transition ${
                        selectedOrder.status === st
                          ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button variant="secondary" onClick={() => setSelectedOrder(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </FeaturePaywall>
  );
}

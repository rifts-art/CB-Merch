import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, ExternalLink, Eye, EyeOff, Plus, Search, Trash2 } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { ProductFormModal } from '../components/admin/ProductFormModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { TableRowSkeleton } from '../components/ui/Skeleton';
import { FallbackImage } from '../components/ui/FallbackImage';
import {
  deleteProduct,
  fetchAdminProducts,
  toggleProductPublish,
} from '../services/adminService';
import { getPublicStorageUrl } from '../services/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatDate, formatINR } from '../utils/formatters';
import type { Product, ProductType } from '../types';

export default function ProductManagement({ productType }: { productType: ProductType }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminProducts(productType);
      setProducts(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load resources.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [productType]);

  const handleTogglePublish = async (row: Product) => {
    try {
      await toggleProductPublish(row.id, !row.is_published);
      setProducts((prev) =>
        prev.map((p) => (p.id === row.id ? { ...p, is_published: !row.is_published } : p))
      );
      showToast(
        row.is_published ? `${row.title} unpublished.` : `${row.title} published.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update visibility.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deletingProduct || !user) return;
    setDeleteBusy(true);
    try {
      await deleteProduct(deletingProduct.id, user.id);
      setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
      showToast('Resource deleted.', 'success');
      setDeletingProduct(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete resource.', 'error');
      setDeletingProduct(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const filtered = products.filter((p) => {
    if (search.trim()) {
      const q = search.toLowerCase();
      return p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    }
    return true;
  });

  const sectionLabel = productType === 'FREE' ? 'Manage Twixtors' : 'Manage Premium Resources';

  return (
    <AdminLayout title={sectionLabel} breadcrumb={`Admin / ${sectionLabel}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#E8DDCE]/50"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${productType === 'FREE' ? 'Twixtors' : 'Premium resources'}...`}
            className="w-full rounded-lg border border-[#29231F] bg-[#161311] pl-10 pr-4 py-2 text-sm text-white focus:border-[#795B45] focus:outline-none min-h-[42px]"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#795B45] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#8C6B52] transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add {productType === 'FREE' ? 'Twixtor' : 'Premium Resource'}
        </button>
      </div>

      {loading ? (
        <TableRowSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#29231F] bg-[#161311] p-12 text-center">
          <p className="text-sm text-[#E8DDCE]/75">
            No {productType === 'FREE' ? 'Twixtor clips' : 'premium resources'} added yet.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#795B45] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#8C6B52]"
          >
            <Plus className="h-4 w-4" /> Add First Resource
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#29231F] bg-[#161311] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#29231F] text-[#E8DDCE]/60">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Resource</th>
                  <th className="px-5 py-3.5 font-medium">Category</th>
                  <th className="px-5 py-3.5 font-medium text-right">Price</th>
                  <th className="px-5 py-3.5 font-medium">Visibility</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#29231F]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#1E1A17] transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-14 rounded overflow-hidden border border-[#29231F] shrink-0 bg-[#111111]">
                          <FallbackImage
                            src={getPublicStorageUrl('product-banners', item.banner_path)}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-white truncate max-w-[240px]">
                            {item.title}
                          </div>
                          <div className="font-mono text-[11px] text-[#E8DDCE]/50">
                            {formatDate(item.created_at)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[#E8DDCE]/80">{item.category}</td>
                    <td className="px-5 py-3.5 text-right font-mono text-white tabular-nums">
                      {formatINR(item.price_inr)}
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(item)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium border ${
                          item.is_published
                            ? 'border-emerald-700/50 bg-emerald-950/40 text-emerald-300'
                            : 'border-[#29231F] bg-[#111111] text-[#E8DDCE]/65'
                        }`}
                      >
                        {item.is_published ? (
                          <>
                            <Eye className="h-3 w-3" /> Published
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" /> Draft
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {item.is_published && (
                          <Link
                            to={`/product/${item.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-[#29231F] p-2 text-[#E8DDCE]/75 hover:text-white hover:bg-[#29231F]"
                            title="Preview public page"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setFormOpen(true);
                          }}
                          className="rounded-lg border border-[#29231F] p-2 text-[#E8DDCE]/75 hover:text-white hover:bg-[#29231F]"
                          title="Edit resource"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingProduct(item)}
                          className="rounded-lg border border-[#29231F] p-2 text-red-400 hover:bg-red-950/50"
                          title="Delete resource"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ProductFormModal
        open={formOpen}
        defaultProductType={productType}
        editingProduct={editing}
        onClose={() => setFormOpen(false)}
        onSaved={loadProducts}
      />

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        title="Delete Resource?"
        description={`Are you sure you want to delete "${deletingProduct?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        busy={deleteBusy}
        onConfirm={handleDelete}
        onCancel={() => setDeletingProduct(null)}
      />
    </AdminLayout>
  );
}

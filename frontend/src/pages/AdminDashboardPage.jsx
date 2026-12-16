import React, { useState, useEffect, useRef } from 'react';
import { 
  TrendingUp, Package, AlertTriangle, ShoppingCart, 
  Upload, Plus, Edit2, Trash2, CheckCircle2, XCircle, 
  Clock, Truck, Store, Download, FileSpreadsheet, RefreshCw, 
  Search, ShieldAlert, Tag, Image as ImageIcon, Printer, MessageCircle,
  QrCode, Volume2, VolumeX, Users, UserPlus, Bell, Phone, Mail, X
} from 'lucide-react';
import { adminService, productService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Navigate, Link } from 'react-router-dom';
import GstInvoiceModal from '../components/GstInvoiceModal';
import UpiQrModal from '../components/UpiQrModal';
import {
  isSoundEnabled,
  setSoundEnabled,
  playPaymentReceivedSound,
  playOrderDeliveredSound,
  playNewOrderSound,
} from '../utils/soundEffects';

export default function AdminDashboardPage() {
  const { user, isAdmin } = useAuth();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'products', 'inventory', 'orders', 'import', 'coupons'
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  // Products Tab State
  const [adminProducts, setAdminProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Product Form State
  const [productForm, setProductForm] = useState({
    title: '',
    product_type: 'book',
    category_id: '',
    author: '',
    publisher: '',
    isbn: '',
    educational_class: '',
    subject: '',
    language: 'English',
    price: '',
    discounted_price: '',
    stock_quantity: 10,
    low_stock_threshold: 5,
    description: '',
    image_url: '',
    is_featured: false,
    is_bestseller: false,
  });
  const [uploadingImage, setUploadingImage] = useState(false);

  // Orders Tab State
  const [orders, setOrders] = useState([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [qrOrder, setQrOrder] = useState(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [bulkDeletingOrders, setBulkDeletingOrders] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  // Delivery Team State
  const [deliveryBoys, setDeliveryBoys] = useState([]);
  const [newDeliveryBoy, setNewDeliveryBoy] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    password: '',
  });
  const [creatingDeliveryBoy, setCreatingDeliveryBoy] = useState(false);

  // Sound & Live Alert State
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [liveAlert, setLiveAlert] = useState(null);
  const [livePopup, setLivePopup] = useState(null);
  const orderSnapRef = useRef(null);

  const formatPaymentMode = (method) => {
    const m = (method || '').toLowerCase();
    if (m === 'upi_qr' || m === 'doorstep_upi_qr' || m === 'upi') return 'UPI QR';
    if (m === 'razorpay_upi') return 'Online UPI';
    if (m === 'razorpay_card') return 'Online Card';
    if (m === 'razorpay_netbanking') return 'NetBanking';
    if (m === 'razorpay_wallet') return 'Wallet';
    if (m === 'cash' || m === 'cash_on_delivery') return 'Cash';
    if (m === 'razorpay') return 'Online (Razorpay)';
    if (m === 'cod') return 'COD';
    if (m === 'store_pay') return 'Pay at Shop';
    return method || 'Cash';
  };

  const handleDownloadDailyExcel = async () => {
    setExportingExcel(true);
    try {
      const res = await adminService.exportDailyOrdersExcel();
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const istStamp = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      a.href = url;
      a.download = `chetan_stationers_daily_orders_${istStamp}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(
        'delivered',
        'Daily Orders Excel Downloaded!',
        'Contains a separate sheet for each IST day (cut over at 00:00 IST) with Products, Payment Mode & UPI UTR.'
      );
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to download Daily Orders Excel.');
    } finally {
      setExportingExcel(false);
    }
  };

  // Inventory Tab State
  const [lowStockItems, setLowStockItems] = useState([]);
  const [restockModalProduct, setRestockModalProduct] = useState(null);
  const [restockAmount, setRestockAmount] = useState(20);

  // Bulk Import State
  const [importFile, setImportFile] = useState(null);
  const [importReport, setImportReport] = useState(null);
  const [importing, setImporting] = useState(false);

  // Coupon Tab State
  const [coupons, setCoupons] = useState([]);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discount_percent: 10,
    min_order_value: 200,
    max_discount_amount: 0,
  });

  // Categories list for select
  const [categories, setCategories] = useState([]);

  // Load analytics & categories
  useEffect(() => {
    if (!isAdmin) return;
    loadAllData();
  }, [isAdmin]);

  // Live background polling every 8s for delivery boy payments (Cash/UPI), deliveries & new orders
  useEffect(() => {
    if (!isAdmin) return;
    const pollOrders = async () => {
      try {
        const res = await adminService.getOrders();
        const latest = res.data || [];
        const prevSnap = orderSnapRef.current;

        if (prevSnap) {
          const newlyPaid = latest.find(
            (o) =>
              o.id in prevSnap &&
              prevSnap[o.id].payment_status !== 'paid' &&
              o.payment_status === 'paid'
          );
          const newlyDelivered = latest.find(
            (o) =>
              o.id in prevSnap &&
              prevSnap[o.id].order_status !== 'delivered' &&
              o.order_status === 'delivered'
          );
          const newOrder = latest.find((o) => !(o.id in prevSnap));

          if (newlyPaid) {
            const modeLabel = formatPaymentMode(newlyPaid.payment_method);
            const alsoDelivered = newlyPaid.order_status === 'delivered';
            playPaymentReceivedSound();
            if (alsoDelivered) {
              setTimeout(() => playOrderDeliveredSound(), 380);
            }
            setLivePopup({
              type: 'payment',
              title: alsoDelivered
                ? `Payment Received (${modeLabel}) & Delivered!`
                : `Payment Received via ${modeLabel}!`,
              subtitle: newlyPaid.delivery_boy_name
                ? `Collected by Delivery Boy: ${newlyPaid.delivery_boy_name}`
                : 'Payment received and auto-updated on Admin Dashboard',
              order: newlyPaid,
              modeLabel,
            });
            setLiveAlert({
              type: 'payment',
              title: `Payment Received (${modeLabel})!`,
              message: `Order ${newlyPaid.id} (${newlyPaid.customer_name}) — ₹${Number(newlyPaid.total_amount).toFixed(2)} paid via ${modeLabel}${alsoDelivered ? ' & auto-marked Delivered' : ''}.`,
            });
            adminService.getAnalytics().then((a) => setAnalytics(a.data)).catch(() => {});
          } else if (newlyDelivered) {
            const modeLabel = formatPaymentMode(newlyDelivered.payment_method);
            playOrderDeliveredSound();
            setLivePopup({
              type: 'delivered',
              title: 'Order Delivered!',
              subtitle: newlyDelivered.delivery_boy_name
                ? `Delivered by: ${newlyDelivered.delivery_boy_name}`
                : 'Order status auto-updated to Delivered',
              order: newlyDelivered,
              modeLabel,
            });
            setLiveAlert({
              type: 'delivered',
              title: 'Order Delivered!',
              message: `Order ${newlyDelivered.id} (${newlyDelivered.customer_name}) marked Delivered.`,
            });
            adminService.getAnalytics().then((a) => setAnalytics(a.data)).catch(() => {});
          } else if (newOrder) {
            playNewOrderSound();
            setLivePopup({
              type: 'order',
              title: 'New Order Received!',
              subtitle: `${newOrder.fulfilment_type === 'pickup' ? 'Store Pickup' : 'Home Delivery'} • ${newOrder.customer_name}`,
              order: newOrder,
              modeLabel: formatPaymentMode(newOrder.payment_method),
            });
            setLiveAlert({
              type: 'order',
              title: 'New Order Received!',
              message: `Order ${newOrder.id} from ${newOrder.customer_name} — ₹${Number(newOrder.total_amount).toFixed(2)} (${newOrder.fulfilment_type})`,
            });
            adminService.getAnalytics().then((a) => setAnalytics(a.data)).catch(() => {});
          }
        }

        const nextSnap = {};
        latest.forEach((o) => {
          nextSnap[o.id] = {
            payment_status: o.payment_status,
            order_status: o.order_status,
            payment_method: o.payment_method,
          };
        });
        orderSnapRef.current = nextSnap;
        setOrders(latest);
      } catch (err) {
        // Silent background poll retry
      }
    };

    const timer = setInterval(pollOrders, 8000);
    return () => clearInterval(timer);
  }, [isAdmin]);

  const showToast = (type, title, message, waUrl = null) => {
    setLiveAlert({ type, title, message, waUrl });
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      playPaymentReceivedSound(true);
    }
  };

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [anaRes, catRes, prodRes, ordRes, lowRes, coupRes, boyRes] = await Promise.all([
        adminService.getAnalytics(),
        productService.getCategories(),
        adminService.getProducts(),
        adminService.getOrders(),
        adminService.getLowStock(),
        adminService.getCoupons(),
        adminService.getDeliveryBoys().catch(() => ({ data: [] })),
      ]);

      const fetchedOrders = ordRes.data || [];
      const snap = {};
      fetchedOrders.forEach((o) => {
        snap[o.id] = {
          payment_status: o.payment_status,
          order_status: o.order_status,
          payment_method: o.payment_method,
        };
      });
      orderSnapRef.current = snap;

      setAnalytics(anaRes.data);
      setCategories(catRes.data || []);
      setAdminProducts(prodRes.data || []);
      setOrders(fetchedOrders);
      setLowStockItems(lowRes.data || []);
      setCoupons(coupRes.data || []);
      setDeliveryBoys(boyRes.data || []);
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isAdmin) {
    return <Navigate to="/login" replace />;
  }

  // ---------------- Handlers ----------------

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...productForm,
        price: parseFloat(productForm.price),
        discounted_price: productForm.discounted_price ? parseFloat(productForm.discounted_price) : null,
        stock_quantity: parseInt(productForm.stock_quantity, 10),
        low_stock_threshold: parseInt(productForm.low_stock_threshold, 10),
        category_id: productForm.category_id ? parseInt(productForm.category_id, 10) : null,
      };

      if (editingProduct) {
        const res = await adminService.updateProduct(editingProduct.id, payload);
        setAdminProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? res.data : p)));
        alert('Product updated successfully.');
      } else {
        const res = await adminService.createProduct(payload);
        setAdminProducts([res.data, ...adminProducts]);
        alert('Product created and added to shop inventory.');
      }

      setShowAddProductModal(false);
      setEditingProduct(null);
      resetProductForm();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to save product.');
    }
  };

  const resetProductForm = () => {
    setProductForm({
      title: '',
      product_type: 'book',
      category_id: '',
      author: '',
      publisher: '',
      isbn: '',
      educational_class: '',
      subject: '',
      language: 'English',
      price: '',
      discounted_price: '',
      stock_quantity: 10,
      low_stock_threshold: 5,
      description: '',
      image_url: '',
      is_featured: false,
      is_bestseller: false,
    });
  };

  const handleEditClick = (prod) => {
    setEditingProduct(prod);
    setProductForm({
      title: prod.title,
      product_type: prod.product_type,
      category_id: prod.category_id || '',
      author: prod.author || '',
      publisher: prod.publisher || '',
      isbn: prod.isbn || '',
      educational_class: prod.educational_class || '',
      subject: prod.subject || '',
      language: prod.language || 'English',
      price: prod.price,
      discounted_price: prod.discounted_price || '',
      stock_quantity: prod.stock_quantity,
      low_stock_threshold: prod.low_stock_threshold || 5,
      description: prod.description || '',
      image_url: prod.image_url || '',
      is_featured: prod.is_featured,
      is_bestseller: prod.is_bestseller,
    });
    setShowAddProductModal(true);
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Are you sure you want to remove this product from the public shop?')) return;
    try {
      await adminService.deleteProduct(id);
      setAdminProducts(adminProducts.filter((p) => p.id !== id));
      alert('Product deactivated.');
    } catch (err) {
      alert('Failed to delete product.');
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const fd = new FormData();
    fd.append('file', file);
    setUploadingImage(true);
    try {
      const res = await adminService.uploadImage(fd);
      setProductForm((prev) => ({ ...prev, image_url: res.data.image_url }));
    } catch (err) {
      alert('Failed to upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await adminService.updateOrderStatus(orderId, { order_status: newStatus });
      const updated = res.data;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (orderSnapRef.current) {
        orderSnapRef.current[orderId] = {
          payment_status: updated.payment_status,
          order_status: updated.order_status,
          payment_method: updated.payment_method,
        };
      }
      if (newStatus === 'delivered') {
        playOrderDeliveredSound();
        showToast('delivered', 'Order Delivered!', `Order ${orderId} has been marked as DELIVERED.`);
      } else {
        showToast('order', 'Order Status Updated', `Order ${orderId} updated to ${newStatus.toUpperCase()}.`);
      }
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update order status.');
    }
  };

  const handleManualDeliveredAndWhatsApp = async (order) => {
    const deliveredSnapshot = { ...order, order_status: 'delivered' };
    const waUrl = getDeliveredWhatsAppUrl(deliveredSnapshot);
    // Open WhatsApp immediately inside user click gesture so browser never blocks popup
    if (waUrl) {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }
    try {
      const res = await adminService.updateOrderStatus(order.id, { order_status: 'delivered' });
      const updated = res.data;
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
      if (orderSnapRef.current) {
        orderSnapRef.current[order.id] = {
          payment_status: updated.payment_status,
          order_status: updated.order_status,
          payment_method: updated.payment_method,
        };
      }
      playOrderDeliveredSound();
      showToast(
        'delivered',
        'Order Marked Delivered & WhatsApp Opened!',
        `Confirmation message for ${order.customer_name} (${order.customer_phone}) is ready to send on WhatsApp.`,
        getDeliveredWhatsAppUrl(updated)
      );
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to mark order as delivered.');
    }
  };

  const handleMarkOrderPaid = async (orderId, paymentMethod = null, upiUtr = '') => {
    try {
      const payload = { payment_status: 'paid' };
      if (paymentMethod) payload.payment_method = paymentMethod;
      if (upiUtr && upiUtr.trim()) payload.upi_utr = upiUtr.trim();
      const res = await adminService.updateOrderStatus(orderId, payload);
      const updated = res.data;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (orderSnapRef.current) {
        orderSnapRef.current[orderId] = {
          payment_status: updated.payment_status,
          order_status: updated.order_status,
          payment_method: updated.payment_method,
        };
      }
      playPaymentReceivedSound();
      showToast(
        'payment',
        'Payment Received!',
        `Order ${orderId} marked as PAID (${formatPaymentMode(updated.payment_method)})${updated.upi_utr ? ` • UTR: ${updated.upi_utr}` : ''}.`
      );
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to mark order as paid.');
    }
  };

  const handleCreateDeliveryBoy = async (e) => {
    e.preventDefault();
    setCreatingDeliveryBoy(true);
    try {
      const res = await adminService.createDeliveryBoy(newDeliveryBoy);
      setDeliveryBoys((prev) => [res.data, ...prev.filter((b) => b.id !== res.data.id)]);
      setNewDeliveryBoy({ full_name: '', email: '', phone_number: '', password: '' });
      showToast(
        'delivered',
        'Delivery Partner Saved & Auto-Assigned!',
        `${res.data.full_name} is now automatically assigned to all Home Delivery orders.`
      );
      loadAllData();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create delivery partner account.');
    } finally {
      setCreatingDeliveryBoy(false);
    }
  };

  const handleRemoveDeliveryBoy = async (boyId, name) => {
    if (!window.confirm(`Remove delivery partner "${name}"? They will no longer be able to access /delivery.`)) {
      return;
    }
    try {
      await adminService.removeDeliveryBoy(boyId);
      setDeliveryBoys((prev) => prev.filter((b) => b.id !== boyId));
      showToast('order', 'Delivery Partner Removed', `${name} has been removed from the delivery team.`);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to remove delivery partner.');
    }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm(`Permanently delete order ${orderId}? Stock will be restored automatically if needed. This cannot be undone.`)) {
      return;
    }
    try {
      await adminService.deleteOrder(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setSelectedOrderIds((prev) => prev.filter((id) => id !== orderId));
      loadAllData();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete order.');
    }
  };

  const toggleSelectOrder = (orderId) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const handleToggleSelectAllOrders = (visibleOrders) => {
    const visibleIds = visibleOrders.map((o) => o.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedOrderIds.includes(id));
    if (allSelected) {
      setSelectedOrderIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedOrderIds(Array.from(new Set([...selectedOrderIds, ...visibleIds])));
    }
  };

  const getCustomerWhatsAppUrl = (order) => {
    const digits = (order.customer_phone || '').replace(/\D/g, '');
    const waPhone = digits.length === 10 ? `91${digits}` : digits.length === 11 && digits.startsWith('0') ? `91${digits.slice(1)}` : digits;
    const itemsText = (order.items || [])
      .map((it, i) => `${i + 1}. ${it.product_title} x${it.quantity} - ₹${Number(it.total_price).toFixed(0)}`)
      .join('\n');
    const payLabel =
      order.payment_status === 'paid'
        ? `PAID (${formatPaymentMode(order.payment_method)})`
        : `Pending (${formatPaymentMode(order.payment_method)})`;
    const fulfilmentLine =
      order.fulfilment_type === 'pickup'
        ? 'Store Pickup: Chetan Stationers, F-1, Shrirang Vihar, Talegaon Dabhade'
        : `Home Delivery: ${order.delivery_address || ''}, ${order.city || 'Talegaon Dabhade'}`;
    const msg =
      `Namaste ${order.customer_name},\n` +
      `Thank you for ordering from *Chetan Stationers, Talegaon Dabhade*!\n\n` +
      `*Order ID:* ${order.id}\n` +
      `*Status:* ${order.order_status.toUpperCase()}\n` +
      `*Payment:* ${payLabel}\n\n` +
      `*Order Items:*\n${itemsText}\n\n` +
      `*Total Cost:* ₹${Number(order.total_amount).toFixed(2)}\n` +
      `${fulfilmentLine}\n\n` +
      `Track your order: ${window.location.origin}/orders?track=${order.id}`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  const getDeliveredWhatsAppUrl = (order) => {
    const digits = (order.customer_phone || '').replace(/\D/g, '');
    if (!digits) return '';
    const waPhone =
      digits.length === 10
        ? `91${digits}`
        : digits.length === 11 && digits.startsWith('0')
        ? `91${digits.slice(1)}`
        : digits;
    const itemsText = (order.items || [])
      .map((it, i) => `${i + 1}. ${it.product_title} ×${it.quantity} — ₹${Number(it.total_price).toFixed(0)}`)
      .join('\n');
    const payLabel =
      order.payment_status === 'paid'
        ? `PAID via ${formatPaymentMode(order.payment_method)}`
        : `Pending (${formatPaymentMode(order.payment_method)})`;
    const msg =
      `Namaste ${order.customer_name},\n` +
      `Your order from *Chetan Stationers, Talegaon Dabhade* has been *DELIVERED*! ✅\n\n` +
      `*Order ID:* ${order.id}\n` +
      `*Payment:* ${payLabel}\n\n` +
      `*Order Items:*\n${itemsText || 'Books & Stationery Order'}\n\n` +
      `*Total Cost:* ₹${Number(order.total_amount).toFixed(2)}\n\n` +
      `Thank you for shopping with *Chetan Stationers*! Visit us again at F-1, Shrirang Vihar, Talegaon Dabhade. 🙏`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  const handleBulkDeleteOrders = async () => {
    if (selectedOrderIds.length === 0) return;
    if (
      !window.confirm(
        `Permanently delete ${selectedOrderIds.length} selected order(s)? Stock will be restored automatically if needed. This cannot be undone.`
      )
    ) {
      return;
    }
    setBulkDeletingOrders(true);
    try {
      const res = await adminService.bulkDeleteOrders(selectedOrderIds);
      const deletedSet = new Set(res.data?.deleted_ids || selectedOrderIds);
      setOrders((prev) => prev.filter((o) => !deletedSet.has(o.id)));
      setSelectedOrderIds([]);
      loadAllData();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete selected orders.');
    } finally {
      setBulkDeletingOrders(false);
    }
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    if (!restockModalProduct) return;

    try {
      const fd = new FormData();
      fd.append('product_id', restockModalProduct.id);
      fd.append('quantity_to_add', restockAmount);
      fd.append('reason', 'admin_restock_delivery');

      const res = await adminService.updateStock(fd);
      setAdminProducts((prev) =>
        prev.map((p) => (p.id === restockModalProduct.id ? { ...p, stock_quantity: res.data.new_stock } : p))
      );
      setRestockModalProduct(null);
      alert(`Successfully added ${restockAmount} units to stock!`);
      // refresh low stock list
      const lowRes = await adminService.getLowStock();
      setLowStockItems(lowRes.data || []);
    } catch (err) {
      alert('Failed to update stock.');
    }
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importFile) {
      alert('Please select a CSV or Excel file.');
      return;
    }

    const fd = new FormData();
    fd.append('file', importFile);
    setImporting(true);
    setImportReport(null);
    try {
      const res = await adminService.importInventory(fd);
      setImportReport(res.data);
      alert(`Import complete! Inserted: ${res.data.inserted}, Updated: ${res.data.updated}`);
      loadAllData();
    } catch (err) {
      alert(err.response?.data?.detail || 'Import failed. Check file format.');
    } finally {
      setImporting(false);
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      const res = await adminService.createCoupon(newCoupon);
      setCoupons([...coupons, res.data]);
      setNewCoupon({ code: '', discount_percent: 10, min_order_value: 200, max_discount_amount: 0 });
      showToast('delivered', 'Coupon Created!', `Promo code ${res.data.code} is now active.`);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create coupon.');
    }
  };

  const handleDeleteCoupon = async (couponId, code) => {
    if (!window.confirm(`Delete coupon "${code}"? Customers will no longer be able to apply this code.`)) {
      return;
    }
    try {
      await adminService.deleteCoupon(couponId);
      setCoupons((prev) => prev.filter((c) => c.id !== couponId));
      showToast('order', 'Coupon Deleted', `Promo code ${code} has been removed.`);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete coupon.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Top Banner */}
      <div className="bg-stationer-navy text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl sm:text-2xl font-serif font-black text-amber-400">CHETAN STATIONERS</span>
            <span className="text-[10px] bg-amber-500 text-slate-900 font-bold px-2 py-0.5 rounded-full uppercase">
              Admin Portal
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Talegaon Dabhade • Shop Inventory, Orders, Stock Alerts & Analytics Control Room
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            onClick={handleToggleSound}
            className={`px-3 py-2.5 rounded-xl transition-colors flex items-center gap-1.5 text-xs font-bold border ${
              soundOn
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
            }`}
            title="Toggle Payment & Order Sound Alerts"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{soundOn ? 'Sound ON' : 'Muted'}</span>
          </button>
          <button
            onClick={() => playPaymentReceivedSound(true)}
            className="px-2.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-xl transition-colors flex items-center gap-1 text-xs font-semibold"
            title="Test Payment Chime"
          >
            <Bell className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Test Chime</span>
          </button>
          <Link
            to="/delivery"
            className="px-3 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-colors flex items-center gap-1.5 text-xs font-bold shadow-sm"
            title="Open Delivery Boy Portal"
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Delivery Portal</span>
          </Link>
          <button
            onClick={loadAllData}
            className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition-colors flex items-center gap-1.5 text-xs font-semibold"
            title="Refresh Data"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={() => {
              resetProductForm();
              setEditingProduct(null);
              setShowAddProductModal(true);
            }}
            className="py-2.5 px-4 bg-stationer-amber hover:bg-stationer-gold text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Book / Item</span>
          </button>
        </div>
      </div>

      {/* Live Sound & Action Notification Toast Banner */}
      {liveAlert && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border shadow-sm text-xs sm:text-sm ${
            liveAlert.type === 'payment' || liveAlert.type === 'delivered'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 shrink-0" />
            <div>
              <strong className="font-bold mr-1.5">{liveAlert.title}</strong>
              <span>{liveAlert.message}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {liveAlert.waUrl && (
              <a
                href={liveAlert.waUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold text-xs flex items-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Open WhatsApp</span>
              </a>
            )}
            <button
              onClick={() => setLiveAlert(null)}
              className="p-1 rounded-lg hover:bg-black/5 shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto gap-2 p-1.5 bg-slate-100 rounded-2xl text-xs font-bold text-slate-600">
        {[
          { id: 'overview', label: 'Overview & Analytics', icon: TrendingUp },
          { id: 'orders', label: `Orders (${orders.length})`, icon: ShoppingCart },
          { id: 'delivery', label: `Delivery Team (${deliveryBoys.length})`, icon: Users },
          { id: 'products', label: `Products (${adminProducts.length})`, icon: Package },
          { id: 'inventory', label: `Stock Alerts (${lowStockItems.length})`, icon: AlertTriangle },
          { id: 'import', label: 'Bulk CSV / Excel', icon: Upload },
          { id: 'coupons', label: 'Coupons', icon: Tag },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 py-2.5 px-4 rounded-xl whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-white text-stationer-navy shadow-sm ring-1 ring-slate-200/60'
                  : 'hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-amber-600' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ---------------- TAB 1: OVERVIEW & ANALYTICS ---------------- */}
      {activeTab === 'overview' && analytics && (
        <div className="space-y-8">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-1">
              <span className="text-xs text-slate-400 font-medium">Total Paid Revenue</span>
              <p className="text-2xl sm:text-3xl font-serif font-black text-slate-900">
                ₹{analytics.total_sales_amount.toFixed(2)}
              </p>
              <p className="text-[11px] text-emerald-600 font-semibold">Monthly: ₹{analytics.monthly_revenue.toFixed(2)}</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-1">
              <span className="text-xs text-slate-400 font-medium">Total Orders Placed</span>
              <p className="text-2xl sm:text-3xl font-serif font-black text-stationer-navy">
                {analytics.total_orders_count}
              </p>
              <p className="text-[11px] text-amber-600 font-semibold">Pending: {analytics.pending_orders_count}</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-1">
              <span className="text-xs text-slate-400 font-medium">Active Shop Catalogue</span>
              <p className="text-2xl sm:text-3xl font-serif font-black text-slate-900">
                {analytics.total_products_count}
              </p>
              <p className="text-[11px] text-slate-500 font-medium">{categories.length} Categories</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-1">
              <span className="text-xs text-slate-400 font-medium">Low Stock Alerts</span>
              <p className="text-2xl sm:text-3xl font-serif font-black text-rose-600">
                {analytics.low_stock_products_count}
              </p>
              <p className="text-[11px] text-rose-600 font-medium">Needs reordering</p>
            </div>
          </div>

          {/* Bestselling and Low-Stock sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
              <h3 className="font-serif font-bold text-base text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-600" />
                <span>Bestselling Products</span>
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {analytics.bestselling_products.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between">
                    <span className="font-bold text-slate-800 truncate max-w-xs">{p.title}</span>
                    <span className="font-serif font-bold text-slate-900">₹{p.price.toFixed(0)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-base text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Immediate Low-Stock Alerts</span>
                </h3>
                <button
                  onClick={() => setActiveTab('inventory')}
                  className="text-xs text-amber-700 font-semibold hover:underline"
                >
                  View All
                </button>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {analytics.low_stock_items.length === 0 ? (
                  <p className="text-slate-400 py-4 italic text-center">All inventory healthy!</p>
                ) : (
                  analytics.low_stock_items.map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between">
                      <span className="font-medium text-slate-800 truncate max-w-xs">{p.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                        {p.stock_quantity} left
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB 2: PRODUCTS MANAGEMENT ---------------- */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <input
                  type="text"
                  placeholder="Filter by book title, author, or ISBN..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>

              <button
                onClick={() => {
                  resetProductForm();
                  setEditingProduct(null);
                  setShowAddProductModal(true);
                }}
                className="px-4 py-2 bg-stationer-amber hover:bg-stationer-gold text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Item</th>
                    <th className="py-3 px-3">Type / Category</th>
                    <th className="py-3 px-3">Class / Subj</th>
                    <th className="py-3 px-3">Price (MRP / Disc)</th>
                    <th className="py-3 px-3">Stock</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adminProducts
                    .filter((p) =>
                      productSearch
                        ? p.title.toLowerCase().includes(productSearch.toLowerCase()) ||
                          p.author?.toLowerCase().includes(productSearch.toLowerCase())
                        : true
                    )
                    .map((prod) => (
                      <tr key={prod.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-3 max-w-xs">
                          <p className="font-bold text-slate-900 truncate" title={prod.title}>
                            {prod.title}
                          </p>
                          <p className="text-slate-400 text-[10px] truncate">
                            {prod.author ? `By ${prod.author}` : prod.publisher}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <span className="capitalize px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">
                            {prod.product_type}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          {prod.educational_class || 'General'}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900">
                            ₹{(prod.discounted_price || prod.price).toFixed(0)}
                          </span>
                          {prod.discounted_price && (
                            <span className="text-slate-400 line-through ml-1.5">
                              ₹{prod.price.toFixed(0)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              prod.stock_quantity <= (prod.low_stock_threshold || 5)
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {prod.stock_quantity}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right space-x-2">
                          <button
                            onClick={() => handleEditClick(prod)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200"
                            title="Edit Product"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(prod.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Deactivate Product"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB 3: INVENTORY & STOCK ALERTS ---------------- */}
      {activeTab === 'inventory' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
            <div>
              <h2 className="font-serif font-bold text-lg text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <span>Low-Stock Products (<strong className="text-rose-600">{lowStockItems.length}</strong> items below threshold)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Receive alerts and instantly log new stock deliveries arriving at Chetan Stationers shop.
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {lowStockItems.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-500 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="font-bold text-slate-800 text-sm">All Inventory Stocked Well!</p>
                  <p>No products currently below their threshold.</p>
                </div>
              ) : (
                lowStockItems.map((prod) => (
                  <div key={prod.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900 text-xs sm:text-sm">{prod.title}</p>
                      <p className="text-xs text-slate-500">
                        Current Available Stock: <strong className="text-rose-600 font-mono text-sm">{prod.stock_quantity} units</strong> (Threshold: {prod.low_stock_threshold || 5})
                      </p>
                    </div>

                    <button
                      onClick={() => setRestockModalProduct(prod)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm"
                    >
                      Restock Product (+Qty)
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB 4: ORDERS MANAGEMENT ---------------- */}
      {activeTab === 'orders' && (() => {
        const visibleOrders = orders.filter((o) =>
          orderStatusFilter !== 'all' ? o.order_status === orderStatusFilter : true
        );
        const allVisibleSelected =
          visibleOrders.length > 0 && visibleOrders.every((o) => selectedOrderIds.includes(o.id));
        return (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-serif font-bold text-lg text-slate-900">
                  Customer Orders ({orders.length})
                </h2>

                <button
                  type="button"
                  onClick={handleDownloadDailyExcel}
                  disabled={exportingExcel}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
                  title="Download Excel register with a separate sheet for each IST day (00:00 IST), Customer, Products, Payment Mode & UPI UTR"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>{exportingExcel ? 'Building Excel...' : 'Daily Orders Excel (.xlsx)'}</span>
                </button>

                {visibleOrders.length > 0 && (
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 cursor-pointer text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={() => handleToggleSelectAllOrders(visibleOrders)}
                      className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <span>Select All ({visibleOrders.length})</span>
                  </label>
                )}

                {selectedOrderIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkDeleteOrders}
                    disabled={bulkDeletingOrders}
                    className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {bulkDeletingOrders
                        ? 'Deleting...'
                        : `Delete Selected (${selectedOrderIds.length})`}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">Filter Status:</span>
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  className="py-1.5 px-3 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="all">All Orders</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="dispatched">Dispatched</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="space-y-4">
              {visibleOrders.map((order) => {
                  const isSelected = selectedOrderIds.includes(order.id);
                  return (
                  <div
                    key={order.id}
                    className={`p-5 rounded-2xl border space-y-3 text-xs transition-colors ${
                      isSelected ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/60 pb-2.5">
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOrder(order.id)}
                          aria-label={`Select order ${order.id}`}
                          className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                        />
                        <span className="font-mono font-bold text-stationer-navy text-sm">{order.id}</span>
                        <span className="text-slate-500">
                          • {new Date(order.created_at).toLocaleString('en-IN')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          order.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          Payment: {order.payment_status} ({formatPaymentMode(order.payment_method)})
                        </span>
                        {order.upi_utr && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                            UTR: {order.upi_utr}
                          </span>
                        )}
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          order.order_status === 'delivered'
                            ? 'bg-emerald-100 text-emerald-800'
                            : order.order_status === 'cancelled'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {order.order_status}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <strong className="text-slate-700 block">Customer:</strong>
                        <p className="font-semibold text-slate-900">{order.customer_name}</p>
                        <p className="text-slate-500">{order.customer_phone}</p>
                      </div>

                      <div>
                        <strong className="text-slate-700 block">Fulfilment:</strong>
                        <p className="font-semibold text-slate-900 capitalize">{order.fulfilment_type}</p>
                        <p className="text-slate-500">{order.delivery_address || 'Talegaon Shop Pickup'}</p>
                      </div>

                      <div>
                        <strong className="text-slate-700 block">Total Amount:</strong>
                        <p className="font-serif font-black text-slate-900 text-sm">₹{order.total_amount.toFixed(2)}</p>
                        <p className="text-slate-500">{order.items?.length || 0} line items</p>
                      </div>
                    </div>

                    {/* Auto-Assigned Delivery Partner Display (for Home Delivery Orders) */}
                    {order.fulfilment_type === 'delivery' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/80">
                        <div className="flex items-center gap-2 text-xs">
                          <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="font-semibold text-slate-700">Delivery Boy:</span>
                          {order.delivery_boy_name || deliveryBoys[0]?.full_name ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                              {order.delivery_boy_name || deliveryBoys[0]?.full_name}
                              {deliveryBoys.find((b) => b.id === order.delivery_boy_id)?.phone_number
                                ? ` • ${deliveryBoys.find((b) => b.id === order.delivery_boy_id).phone_number}`
                                : deliveryBoys[0]?.phone_number && !order.delivery_boy_id
                                ? ` • ${deliveryBoys[0].phone_number}`
                                : ''}
                            </span>
                          ) : (
                            <button
                              onClick={() => setActiveTab('delivery')}
                              className="text-xs font-bold text-amber-700 hover:underline"
                            >
                              + Add Delivery Boy in Delivery Team
                            </button>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 font-medium">Auto-assigned</span>
                      </div>
                    )}

                    {/* Order Status Action Controls */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/60">
                      <span className="font-semibold text-slate-600">Actions:</span>
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, 'confirmed')}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-semibold"
                      >
                        Confirm
                      </button>
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, 'dispatched')}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-semibold"
                      >
                        Dispatch / Ready
                      </button>
                      <button
                        onClick={() => handleManualDeliveredAndWhatsApp(order)}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1"
                        title="Manually mark Delivered & send WhatsApp confirmation with order items and total cost to customer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Delivered + WhatsApp</span>
                      </button>
                      {order.payment_status !== 'paid' && (
                        <>
                          <button
                            onClick={() => setQrOrder(order)}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold flex items-center gap-1"
                            title="Generate exact-amount UPI QR Code for customer to scan & pay"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>UPI QR</span>
                          </button>
                          <button
                            onClick={() => handleMarkOrderPaid(order.id)}
                            className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-bold"
                          >
                            Mark Paid
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => setInvoiceOrder(order)}
                        className="px-2.5 py-1 bg-stationer-navy hover:bg-slate-800 text-white rounded-lg font-bold flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print GST Invoice</span>
                      </button>
                      <a
                        href={getCustomerWhatsAppUrl(order)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 bg-[#25D366] hover:bg-[#1ebe5d] text-white rounded-lg font-bold flex items-center gap-1"
                        title="Send order details & total to customer's WhatsApp"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp Customer</span>
                      </a>
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, 'cancelled')}
                        className="px-2.5 py-1 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg font-semibold"
                      >
                        Cancel Order
                      </button>
                      <button
                        onClick={() => handleDeleteOrder(order.id)}
                        className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold flex items-center gap-1"
                        title="Permanently delete order"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                  );
                })}
            </div>
          </div>
        </div>
        );
      })()}

      {/* ---------------- TAB 5: BULK CSV / EXCEL IMPORT ---------------- */}
      {activeTab === 'import' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-serif font-bold text-lg text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  <span>Bulk Inventory Upload from Excel / CSV</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Upload hundreds of books or stationery items in one click instead of manual entry.
                </p>
              </div>

              <a
                href="/api/admin/sample-csv"
                download="chetan_stationers_inventory_template.csv"
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-4 h-4 text-amber-600" />
                <span>Download Sample CSV Template</span>
              </a>
            </div>

            {/* Upload Area */}
            <form onSubmit={handleImportSubmit} className="space-y-4">
              <div className="p-8 border-2 border-dashed border-slate-300 rounded-2xl text-center space-y-3 bg-slate-50 hover:bg-slate-100/60 transition-colors">
                <Upload className="w-10 h-10 text-slate-400 mx-auto" />
                <div>
                  <label className="text-sm font-bold text-stationer-navy hover:underline cursor-pointer">
                    <span>Click to browse your file</span>
                    <input
                      type="file"
                      accept=".csv, .xlsx, .xls"
                      onChange={(e) => setImportFile(e.target.files[0])}
                      className="hidden"
                    />
                  </label>
                  <p className="text-xs text-slate-500 mt-1">Supports CSV, Microsoft Excel (.xlsx, .xls)</p>
                </div>
                {importFile && (
                  <p className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 py-1 px-3 rounded-full inline-block">
                    Selected: {importFile.name} ({(importFile.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={importing || !importFile}
                className="w-full py-3.5 bg-stationer-navy hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" />
                <span>{importing ? 'Processing Spreadsheet...' : 'Upload & Sync Inventory'}</span>
              </button>
            </form>

            {/* Import Report */}
            {importReport && (
              <div className="p-5 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs space-y-2">
                <h4 className="font-bold text-emerald-900 text-sm flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Import Report Completed</span>
                </h4>
                <div className="grid grid-cols-3 gap-2 text-center pt-2">
                  <div className="bg-white p-2 rounded-lg border border-emerald-100">
                    <p className="text-slate-500">Processed</p>
                    <p className="font-bold text-slate-800 text-sm">{importReport.total_rows_processed}</p>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-emerald-100">
                    <p className="text-slate-500">New Items Added</p>
                    <p className="font-bold text-emerald-700 text-sm">{importReport.inserted}</p>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-emerald-100">
                    <p className="text-slate-500">Stock Updated</p>
                    <p className="font-bold text-blue-700 text-sm">{importReport.updated}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------- TAB 6: COUPONS ---------------- */}
      {activeTab === 'coupons' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
            <h2 className="font-serif font-bold text-lg text-slate-900">
              Discount Coupons Management
            </h2>

            {/* Create Coupon Form */}
            <form onSubmit={handleCreateCoupon} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Coupon Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. EXAM20"
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl uppercase font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Discount % *</label>
                <input
                  type="number"
                  required
                  min="1"
                  max="100"
                  value={newCoupon.discount_percent}
                  onChange={(e) => setNewCoupon({ ...newCoupon, discount_percent: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Min Order Value (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={newCoupon.min_order_value}
                  onChange={(e) => setNewCoupon({ ...newCoupon, min_order_value: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <button
                type="submit"
                className="py-2.5 px-4 bg-stationer-navy hover:bg-slate-800 text-white font-bold rounded-xl"
              >
                Create Promo Code
              </button>
            </form>

            {/* Active Coupons List */}
            {coupons.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 text-xs text-slate-500">
                No active coupons right now. Use the form above to create one.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {coupons.map((c) => (
                  <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-sm text-stationer-navy bg-slate-100 px-3 py-1 rounded-lg">
                        {c.code}
                      </span>
                      <span className="text-slate-600 font-semibold">{c.discount_percent}% Discount</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-500 font-medium">Min Order: ₹{c.min_order_value}</span>
                      <button
                        onClick={() => handleDeleteCoupon(c.id, c.code)}
                        className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold flex items-center gap-1 transition-colors"
                        title={`Delete coupon ${c.code}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------- TAB 7: DELIVERY TEAM (DELIVERY BOY HANDLES) ---------------- */}
      {activeTab === 'delivery' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-serif font-bold text-lg text-slate-900 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-emerald-600" />
                  <span>Delivery Boy Accounts & Doorstep QR Team</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Create separate logins for your delivery boys. When they log in at{' '}
                  <span className="font-mono font-semibold text-slate-700">{window.location.origin}/login</span>,
                  they go straight to the mobile-friendly Delivery Portal where they can call customers, open Google Maps, show exact-amount UPI QR codes, and mark orders delivered.
                </p>
              </div>
              <Link
                to="/delivery"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
              >
                <Truck className="w-4 h-4" />
                <span>Preview Delivery Portal</span>
              </Link>
            </div>

            {/* Add Delivery Boy Form */}
            <form
              onSubmit={handleCreateDeliveryBoy}
              className="p-5 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul Patil"
                  value={newDeliveryBoy.full_name}
                  onChange={(e) => setNewDeliveryBoy({ ...newDeliveryBoy, full_name: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Login Email *</label>
                <input
                  type="email"
                  required
                  placeholder="rahul@chetanstationers.in"
                  value={newDeliveryBoy.email}
                  onChange={(e) => setNewDeliveryBoy({ ...newDeliveryBoy, email: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  placeholder="9876543210"
                  value={newDeliveryBoy.phone_number}
                  onChange={(e) => setNewDeliveryBoy({ ...newDeliveryBoy, phone_number: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Password *</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  placeholder="Min 6 characters"
                  value={newDeliveryBoy.password}
                  onChange={(e) => setNewDeliveryBoy({ ...newDeliveryBoy, password: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={creatingDeliveryBoy}
                className="py-2.5 px-4 bg-stationer-navy hover:bg-slate-800 disabled:opacity-50 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                <span>{creatingDeliveryBoy ? 'Creating...' : 'Add Delivery Boy'}</span>
              </button>
            </form>

            {/* Delivery Boys List */}
            {deliveryBoys.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 text-xs text-slate-500">
                No delivery partners added yet. Use the form above to add your first delivery boy!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {deliveryBoys.map((boy) => {
                  const assignedCount = orders.filter(
                    (o) => o.delivery_boy_id === boy.id && o.order_status !== 'delivered' && o.order_status !== 'cancelled'
                  ).length;
                  const deliveredCount = orders.filter(
                    (o) => o.delivery_boy_id === boy.id && o.order_status === 'delivered'
                  ).length;

                  return (
                    <div
                      key={boy.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{boy.full_name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                            Delivery Partner
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-slate-600">
                          <span className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            {boy.email}
                          </span>
                          {boy.phone_number && (
                            <a href={`tel:${boy.phone_number}`} className="flex items-center gap-1 text-blue-700 hover:underline font-medium">
                              <Phone className="w-3.5 h-3.5" />
                              {boy.phone_number}
                            </a>
                          )}
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-semibold">
                            Active Deliveries: {assignedCount}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-semibold">
                            Completed: {deliveredCount}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleRemoveDeliveryBoy(boy.id, boy.full_name)}
                        className="p-2 text-rose-600 hover:bg-rose-100 rounded-xl transition-colors"
                        title="Remove Delivery Partner"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------- PRODUCT ADD / EDIT MODAL ---------------- */}
      {showAddProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-5 my-8 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-lg text-slate-900">
                {editingProduct ? 'Edit Product Details' : 'Add New Book or Stationery'}
              </h3>
              <button
                onClick={() => setShowAddProductModal(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Title / Book Name *</label>
                  <input
                    type="text"
                    required
                    value={productForm.title}
                    onChange={(e) => setProductForm({ ...productForm, title: e.target.value })}
                    placeholder="e.g. Navneet Science Digest Class 10"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Type *</label>
                  <select
                    value={productForm.product_type}
                    onChange={(e) => setProductForm({ ...productForm, product_type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="book">Book / Textbook</option>
                    <option value="stationery">Stationery</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Category</label>
                  <select
                    value={productForm.category_id}
                    onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Educational Class (e.g. Class 10)</label>
                  <input
                    type="text"
                    value={productForm.educational_class}
                    onChange={(e) => setProductForm({ ...productForm, educational_class: e.target.value })}
                    placeholder="Class 10, General, College..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Subject (e.g. Mathematics)</label>
                  <input
                    type="text"
                    value={productForm.subject}
                    onChange={(e) => setProductForm({ ...productForm, subject: e.target.value })}
                    placeholder="Mathematics, Science, Art..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Author / Writer</label>
                  <input
                    type="text"
                    value={productForm.author}
                    onChange={(e) => setProductForm({ ...productForm, author: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Publisher</label>
                  <input
                    type="text"
                    value={productForm.publisher}
                    onChange={(e) => setProductForm({ ...productForm, publisher: e.target.value })}
                    placeholder="NCERT, Balbharati, Navneet, Classmate..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">ISBN / Barcode</label>
                  <input
                    type="text"
                    value={productForm.isbn}
                    onChange={(e) => setProductForm({ ...productForm, isbn: e.target.value })}
                    placeholder="978-81-..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Language</label>
                  <input
                    type="text"
                    value={productForm.language}
                    onChange={(e) => setProductForm({ ...productForm, language: e.target.value })}
                    placeholder="English, Marathi, Hindi"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Price (MRP ₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Discounted Selling Price (₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={productForm.discounted_price}
                    onChange={(e) => setProductForm({ ...productForm, discounted_price: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Available Stock (Units) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={productForm.stock_quantity}
                    onChange={(e) => setProductForm({ ...productForm, stock_quantity: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Low-Stock Alert Threshold</label>
                  <input
                    type="number"
                    min="1"
                    value={productForm.low_stock_threshold}
                    onChange={(e) => setProductForm({ ...productForm, low_stock_threshold: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              {/* Image Upload field */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Product Photo URL or File Upload</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={productForm.image_url}
                    onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })}
                    placeholder="Paste image URL (https://...)"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-xl"
                  />
                  <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer text-slate-700 font-semibold flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload'}</span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <textarea
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              {/* Flags */}
              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={productForm.is_featured}
                    onChange={(e) => setProductForm({ ...productForm, is_featured: e.target.checked })}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span>Featured Product</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={productForm.is_bestseller}
                    onChange={(e) => setProductForm({ ...productForm, is_bestseller: e.target.checked })}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span>Mark as Bestseller</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddProductModal(false)}
                  className="px-4 py-2 text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-stationer-amber hover:bg-stationer-gold text-white font-bold rounded-xl shadow-md"
                >
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- RESTOCK MODAL ---------------- */}
      {restockModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-serif font-bold text-base text-slate-900">
              Restock Item
            </h3>
            <p className="text-xs text-slate-600">
              {restockModalProduct.title} (Current stock: {restockModalProduct.stock_quantity})
            </p>

            <form onSubmit={handleRestockSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Quantity to Add</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={restockAmount}
                  onChange={(e) => setRestockAmount(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-bold"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRestockModalProduct(null)}
                  className="px-3 py-1.5 text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
                >
                  Confirm Restock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GST Invoice Print / PDF Modal */}
      {invoiceOrder && (
        <GstInvoiceModal
          order={invoiceOrder}
          onClose={() => setInvoiceOrder(null)}
        />
      )}

      {/* Dynamic UPI QR Code Modal for Shop Counter / Doorstep Payment */}
      {qrOrder && (
        <UpiQrModal
          order={qrOrder}
          onClose={() => setQrOrder(null)}
          onConfirmPaid={async (ord, mode, utr) => {
            await handleMarkOrderPaid(ord.id, mode || 'upi_qr', utr);
          }}
        />
      )}

      {/* Live Sound Alert Popup Modal (Delivery Boy Payment / Delivery / New Order) */}
      {livePopup && livePopup.order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in duration-200">
            <div
              className={`px-6 py-5 text-white flex items-start justify-between gap-3 ${
                livePopup.type === 'payment' || livePopup.type === 'delivered'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-700'
                  : 'bg-gradient-to-r from-stationer-navy to-slate-800'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <Bell className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-serif font-black text-lg leading-tight">{livePopup.title}</h3>
                  <p className="text-xs text-white/90 mt-1">{livePopup.subtitle}</p>
                </div>
              </div>
              <button
                onClick={() => setLivePopup(null)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white"
                aria-label="Close popup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {/* Amount & Auto-Updated Status Strip */}
              <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Amount</p>
                  <p className="text-2xl font-serif font-black text-slate-900">
                    ₹{Number(livePopup.order.total_amount).toFixed(2)}
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <span
                    className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                      livePopup.order.payment_status === 'paid'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {livePopup.order.payment_status === 'paid'
                      ? `PAID • ${livePopup.modeLabel}`
                      : `PENDING • ${livePopup.modeLabel}`}
                  </span>
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-stationer-navy text-white">
                      Status: {livePopup.order.order_status}
                    </span>
                  </div>
                </div>
              </div>

              {/* Customer & Order Info */}
              <div className="space-y-1">
                <p className="font-mono font-bold text-stationer-navy text-sm">{livePopup.order.id}</p>
                <p className="font-bold text-slate-900">
                  {livePopup.order.customer_name} • {livePopup.order.customer_phone}
                </p>
                {livePopup.order.delivery_boy_name && (
                  <p className="text-emerald-700 font-semibold flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5" />
                    Delivery Boy: {livePopup.order.delivery_boy_name}
                  </p>
                )}
                {livePopup.order.upi_utr && (
                  <p className="inline-block mt-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 font-mono font-bold text-indigo-800">
                    UPI UTR / Ref: {livePopup.order.upi_utr}
                  </p>
                )}
              </div>

              {/* Items Summary */}
              {livePopup.order.items?.length > 0 && (
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1 max-h-32 overflow-y-auto">
                  {livePopup.order.items.map((it, idx) => (
                    <div key={it.id || idx} className="flex justify-between gap-2 text-slate-700">
                      <span className="truncate">
                        {idx + 1}. {it.product_title} ×{it.quantity}
                      </span>
                      <span className="font-bold shrink-0">₹{Number(it.total_price).toFixed(0)}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Actions inside Popup */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <a
                  href={getDeliveredWhatsAppUrl(livePopup.order)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setLivePopup(null)}
                  className="py-2.5 px-3 bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Customer</span>
                </a>
                <button
                  onClick={() => {
                    const ord = livePopup.order;
                    setLivePopup(null);
                    setInvoiceOrder(ord);
                  }}
                  className="py-2.5 px-3 bg-stationer-navy hover:bg-slate-800 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print GST Bill</span>
                </button>
              </div>

              <button
                onClick={() => setLivePopup(null)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors"
              >
                OK, Got It
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

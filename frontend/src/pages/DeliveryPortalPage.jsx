import React, { useEffect, useState, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Truck, Phone, MapPin, QrCode, CheckCircle2, MessageCircle,
  RefreshCw, Volume2, VolumeX, Package, Banknote, Navigation, Clock
} from 'lucide-react';
import { deliveryService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import UpiQrModal from '../components/UpiQrModal';
import {
  isSoundEnabled,
  setSoundEnabled,
  playPaymentReceivedSound,
  playOrderDeliveredSound,
  playNewOrderSound,
} from '../utils/soundEffects';

export default function DeliveryPortalPage() {
  const { user, isDelivery, isAdmin } = useAuth();
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState('active'); // 'active' | 'delivered'
  const [loading, setLoading] = useState(true);
  const [qrOrder, setQrOrder] = useState(null);
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const prevIdsRef = useRef(null);

  const canAccess = isDelivery || isAdmin;

  const fetchOrders = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await deliveryService.getOrders(tab);
      const list = res.data || [];
      if (tab === 'active') {
        const currentIds = new Set(list.map((o) => o.id));
        if (prevIdsRef.current) {
          const hasNew = list.some((o) => !prevIdsRef.current.has(o.id));
          if (hasNew) playNewOrderSound();
        }
        prevIdsRef.current = currentIds;
      }
      setOrders(list);
    } catch (err) {
      console.error('Failed to load delivery orders:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (!canAccess) return;
    fetchOrders(false);
    const interval = setInterval(() => fetchOrders(true), 20000);
    return () => clearInterval(interval);
  }, [canAccess, tab]);

  if (!canAccess) {
    return <Navigate to="/login" replace />;
  }

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playPaymentReceivedSound(true);
  };

  const handleStartDelivery = async (orderId) => {
    try {
      const res = await deliveryService.updateOrder(orderId, { order_status: 'dispatched' });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.data : o)));
      playNewOrderSound();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to mark Out for Delivery.');
    }
  };

  const handleConfirmPaid = async (order, mode = 'upi_qr', upiUtr = '') => {
    try {
      await deliveryService.updateOrder(order.id, {
        payment_status: 'paid',
        collection_mode: mode,
        order_status: 'delivered',
        upi_utr: upiUtr || undefined,
      });
      playPaymentReceivedSound();
      setTimeout(() => playOrderDeliveredSound(), 350);
      fetchOrders(false);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update payment.');
    }
  };

  const handleMarkDelivered = async (order, collectMode = null) => {
    const needsCollection = order.payment_status !== 'paid';
    if (needsCollection && !collectMode) {
      const ok = window.confirm(
        `Collect ₹${Number(order.total_amount).toFixed(2)} (Cash) from ${order.customer_name} and mark Order ${order.id} as PAID & DELIVERED?`
      );
      if (!ok) return;
    }
    try {
      const payload = { order_status: 'delivered' };
      if (needsCollection) {
        payload.payment_status = 'paid';
        payload.collection_mode = collectMode || 'cash';
      }
      await deliveryService.updateOrder(order.id, payload);
      playOrderDeliveredSound();
      if (needsCollection) {
        setTimeout(() => playPaymentReceivedSound(), 320);
      }
      fetchOrders(false);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to mark order delivered.');
    }
  };

  const getMapsUrl = (order) => {
    const q = `${order.delivery_address || ''}, ${order.city || 'Talegaon Dabhade'}, ${order.state || 'Maharashtra'} ${order.pin_code || '410506'}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  };

  const getWhatsAppUrl = (order) => {
    const digits = (order.customer_phone || '').replace(/\D/g, '');
    const wa = digits.length === 10 ? `91${digits}` : digits;
    const msg = `Namaste ${order.customer_name}, I am on the way from Chetan Stationers with your Order ${order.id} (Total: ₹${Number(order.total_amount).toFixed(2)}).`;
    return `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`;
  };

  const pendingToCollect = orders
    .filter((o) => o.payment_status !== 'paid')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      {/* Top Delivery Partner Banner */}
      <div className="bg-gradient-to-r from-stationer-navy to-slate-900 text-white p-5 rounded-3xl shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif font-black text-lg text-amber-400">DELIVERY PORTAL</h1>
              <span className="text-[10px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded-full uppercase">
                Live
              </span>
            </div>
            <p className="text-xs text-slate-300">
              {user?.full_name} • Chetan Stationers, Talegaon
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
              soundOn ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
            }`}
            title="Toggle payment & delivery sound chimes"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{soundOn ? 'Sound ON' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={() => fetchOrders(false)}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl"
            title="Refresh Deliveries"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Summary Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-slate-400 uppercase">
            {tab === 'active' ? 'Pending Deliveries' : 'Completed Deliveries'}
          </p>
          <p className="text-2xl font-serif font-black text-stationer-navy mt-0.5">{orders.length}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-slate-400 uppercase">Cash / UPI to Collect</p>
          <p className="text-2xl font-serif font-black text-amber-600 mt-0.5">
            ₹{pendingToCollect.toFixed(0)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl text-xs font-bold">
        <button
          onClick={() => setTab('active')}
          className={`py-2.5 rounded-xl transition-all ${
            tab === 'active' ? 'bg-white text-stationer-navy shadow-sm' : 'text-slate-600'
          }`}
        >
          Active Deliveries
        </button>
        <button
          onClick={() => setTab('delivered')}
          className={`py-2.5 rounded-xl transition-all ${
            tab === 'delivered' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
          }`}
        >
          Delivered History
        </button>
      </div>

      {/* Delivery Orders List */}
      {loading ? (
        <div className="py-16 text-center text-slate-400 text-sm">Loading delivery queue...</div>
      ) : orders.length === 0 ? (
        <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
          <Package className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="font-bold text-slate-700 text-sm">
            {tab === 'active' ? 'No pending home deliveries right now!' : 'No delivered orders yet.'}
          </p>
          <p className="text-xs text-slate-400">New delivery orders auto-refresh every 20 seconds.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isPaid = order.payment_status === 'paid';
            const isDispatched = order.order_status === 'dispatched';
            const isDelivered = order.order_status === 'delivered';
            return (
              <div
                key={order.id}
                className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4"
              >
                {/* Order Top Row */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-stationer-navy text-sm">{order.id}</span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          isDelivered
                            ? 'bg-emerald-100 text-emerald-800'
                            : isDispatched
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isDispatched ? 'Out for Delivery' : order.order_status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(order.created_at).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-serif font-black text-lg text-slate-900">
                      ₹{Number(order.total_amount).toFixed(2)}
                    </p>
                    <span
                      className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {isPaid
                        ? order.payment_method === 'upi_qr'
                          ? 'PAID (UPI QR)'
                          : order.payment_method === 'cash'
                          ? 'PAID (CASH)'
                          : 'PAID ONLINE'
                        : 'COLLECT ON DELIVERY'}
                    </span>
                  </div>
                </div>

                {/* Customer & Address */}
                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-slate-900 text-sm">{order.customer_name}</p>
                  <p className="text-slate-600 flex items-start gap-1.5 leading-relaxed">
                    <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      {order.delivery_address}, {order.city} - {order.pin_code}
                    </span>
                  </p>
                  {order.order_notes && (
                    <p className="text-[11px] bg-amber-50 text-amber-900 px-3 py-1.5 rounded-lg border border-amber-200/70">
                      <strong>Note:</strong> {order.order_notes}
                    </p>
                  )}
                </div>

                {/* Items Checklist */}
                <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 space-y-1 text-xs">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Items to Hand Over ({order.items?.length || 0})
                  </p>
                  {(order.items || []).map((it) => (
                    <div key={it.id} className="flex justify-between gap-2 text-slate-700">
                      <span className="truncate font-medium">
                        • {it.product_title} <strong>×{it.quantity}</strong>
                      </span>
                      <span className="font-semibold shrink-0">₹{Number(it.total_price).toFixed(0)}</span>
                    </div>
                  ))}
                </div>

                {/* Quick Contact & Map Buttons */}
                <div className="grid grid-cols-3 gap-2 text-xs font-bold">
                  <a
                    href={`tel:${order.customer_phone}`}
                    className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-stationer-navy" />
                    <span>Call</span>
                  </a>
                  <a
                    href={getWhatsAppUrl(order)}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 text-emerald-800 flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={getMapsUrl(order)}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 flex items-center justify-center gap-1.5"
                  >
                    <Navigation className="w-3.5 h-3.5 text-blue-600" />
                    <span>Maps</span>
                  </a>
                </div>

                {/* Delivery Action Controls */}
                {!isDelivered && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {!isPaid && (
                        <button
                          type="button"
                          onClick={() => setQrOrder(order)}
                          className="py-3 px-4 rounded-xl bg-stationer-navy hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm"
                        >
                          <QrCode className="w-4 h-4 text-amber-400" />
                          <span>Show UPI QR (₹{Number(order.total_amount).toFixed(0)})</span>
                        </button>
                      )}

                      {!isDispatched && (
                        <button
                          type="button"
                          onClick={() => handleStartDelivery(order.id)}
                          className="py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm"
                        >
                          <Truck className="w-4 h-4" />
                          <span>Out for Delivery</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleMarkDelivered(order)}
                        className={`py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm ${
                          isPaid || isDispatched ? 'sm:col-span-2' : ''
                        }`}
                      >
                        {isPaid ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Mark Order Delivered</span>
                          </>
                        ) : (
                          <>
                            <Banknote className="w-4 h-4" />
                            <span>Cash Collected (₹{Number(order.total_amount).toFixed(0)}) & Delivered</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Doorstep UPI QR Modal */}
      {qrOrder && (
        <UpiQrModal
          order={qrOrder}
          onConfirmPaid={async (ord, mode, utr) => {
            await handleConfirmPaid(ord, mode, utr);
          }}
          onPaymentAutoConfirmed={() => {
            fetchOrders(false);
          }}
          onClose={() => setQrOrder(null)}
        />
      )}
    </div>
  );
}

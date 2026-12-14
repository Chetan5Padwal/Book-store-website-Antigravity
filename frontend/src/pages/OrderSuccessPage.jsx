import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  CheckCircle2, ShoppingBag, Truck, Store, MapPin, 
  Phone, ArrowRight, MessageSquare, Clock, Printer 
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { orderService } from '../services/api';
import GstInvoiceModal from '../components/GstInvoiceModal';
import { playPaymentReceivedSound } from '../utils/soundEffects';

export default function OrderSuccessPage() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showInvoice, setShowInvoice] = useState(false);

  useEffect(() => {
    // Launch celebratory confetti
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#d97706', '#0f2744', '#10b981', '#f59e0b']
      });
    } catch (e) {
      // ignore if canvas not supported
    }

    const fetchOrder = async () => {
      try {
        const res = await orderService.getOrderById(orderId);
        setOrder(res.data);
        playPaymentReceivedSound();
      } catch (err) {
        console.error('Failed to load order info:', err);
      } finally {
        setLoading(false);
      }
    };
    if (orderId) {
      fetchOrder();
    }
  }, [orderId]);

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-8">
      
      {/* Success Card Header */}
      <div className="bg-white p-8 rounded-3xl border border-slate-200/80 shadow-md text-center space-y-4">
        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
            Order Confirmed & Received
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 mt-2">
            Thank You, {order?.customer_name || 'Valued Customer'}!
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Your order has been booked with <strong>Chetan Stationers, Talegaon</strong>.
          </p>
        </div>

        {/* Unique Order ID Pill */}
        <div className="inline-block bg-slate-50 border border-slate-200 rounded-2xl px-6 py-3">
          <p className="text-xs text-slate-400 font-medium">Unique Order Reference ID</p>
          <p className="text-xl font-mono font-black text-stationer-navy tracking-wider mt-0.5">
            {orderId}
          </p>
        </div>
      </div>

      {/* Order Details Breakdown */}
      {order && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
          <h2 className="font-serif font-bold text-slate-900 text-base sm:text-lg border-b border-slate-100 pb-3">
            Fulfilment & Order Summary
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                {order.fulfilment_type === 'pickup' ? (
                  <>
                    <Store className="w-4 h-4 text-amber-600" />
                    <span>Store Pickup (Talegaon Shop)</span>
                  </>
                ) : (
                  <>
                    <Truck className="w-4 h-4 text-emerald-600" />
                    <span>Home Delivery</span>
                  </>
                )}
              </div>

              {order.fulfilment_type === 'pickup' ? (
                <p className="text-slate-600 leading-relaxed">
                  Collect from: <strong>Chetan Stationers</strong>, F-1, Shrirang Vihar, Talegaon Dabhade. Please mention Order ID <strong>{order.id}</strong> at the counter.
                </p>
              ) : (
                <p className="text-slate-600 leading-relaxed">
                  Delivering to: {order.delivery_address}, {order.city} - {order.pin_code}
                </p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span>Payment Status</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${
                  order.payment_status === 'paid' 
                    ? 'bg-emerald-100 text-emerald-800' 
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {order.payment_status}
                </span>
              </div>
              <p className="text-slate-600">
                Method:{' '}
                <strong>
                  {order.payment_method === 'razorpay'
                    ? 'Online (Razorpay)'
                    : order.payment_method === 'cod'
                    ? 'Cash on Delivery (Cash / UPI)'
                    : order.payment_method === 'store_pay'
                    ? 'Pay Cash / UPI at Shop on Pickup'
                    : order.payment_method}
                </strong>
              </p>
              <p className="text-slate-600">
                Total Amount: <strong className="text-slate-900 font-serif text-sm">₹{order.total_amount.toFixed(2)}</strong>
              </p>
            </div>
          </div>

          {/* Items */}
          <div className="pt-2">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Items Ordered</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {order.items?.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-800">{item.product_title}</p>
                    <p className="text-slate-400">Qty: {item.quantity} × ₹{item.unit_price.toFixed(0)}</p>
                  </div>
                  <span className="font-serif font-bold text-slate-900">
                    ₹{item.total_price.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Helpful Actions */}
      <div className="flex flex-col sm:flex-row items-center gap-4">
        {order && (
          <button
            type="button"
            onClick={() => setShowInvoice(true)}
            className="w-full sm:flex-1 py-3.5 px-4 rounded-2xl bg-stationer-amber hover:bg-stationer-gold text-white font-bold text-xs sm:text-sm text-center shadow-md transition-all flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save GST Invoice</span>
          </button>
        )}

        <Link
          to={`/orders?track=${orderId}`}
          className="w-full sm:flex-1 py-3.5 px-4 rounded-2xl bg-stationer-navy hover:bg-slate-800 text-white font-bold text-xs sm:text-sm text-center shadow-md transition-all flex items-center justify-center gap-2"
        >
          <span>Track Order Status</span>
          <ArrowRight className="w-4 h-4" />
        </Link>

        <a
          href={`https://wa.me/917840973494?text=${encodeURIComponent(
            order
              ? `Namaste Chetan Stationers!\nOrder Confirmed: ${order.id}\nName: ${order.customer_name}\nPayment: ${order.payment_status.toUpperCase()} (${order.payment_method})\n\nItems:\n${(order.items || [])
                  .map((it, i) => `${i + 1}. ${it.product_title} x${it.quantity} - ₹${Number(it.total_price).toFixed(0)}`)
                  .join('\n')}\n\nTotal: ₹${Number(order.total_amount).toFixed(2)}`
              : `Namaste Chetan Stationers, I have placed Order ${orderId}. Please confirm.`
          )}`}
          target="_blank"
          rel="noreferrer"
          className="w-full sm:flex-1 py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm text-center shadow-md transition-all flex items-center justify-center gap-2"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Share Order on WhatsApp</span>
        </a>
      </div>

      <div className="text-center pt-2">
        <Link to="/products" className="text-xs font-semibold text-stationer-amber hover:underline">
          Continue Browsing Chetan Stationers Catalogue
        </Link>
      </div>

      {showInvoice && order && (
        <GstInvoiceModal order={order} onClose={() => setShowInvoice(false)} />
      )}

    </div>
  );
}

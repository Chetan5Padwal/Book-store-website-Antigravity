import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  Search, Package, Clock, CheckCircle2, Truck, 
  Store, AlertCircle, ArrowRight, XCircle, Printer 
} from 'lucide-react';
import { orderService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import GstInvoiceModal from '../components/GstInvoiceModal';

export default function OrderTrackingPage() {
  const [searchParams] = useSearchParams();
  const trackIdParam = searchParams.get('track') || '';

  const [searchOrderId, setSearchOrderId] = useState(trackIdParam);
  const [searchedOrder, setSearchedOrder] = useState(null);
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [myOrders, setMyOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (trackIdParam) {
      handleLookup(trackIdParam);
    }
  }, [trackIdParam]);

  useEffect(() => {
    if (isAuthenticated) {
      const loadUserOrders = async () => {
        try {
          const res = await orderService.getMyOrders();
          setMyOrders(res.data || []);
        } catch (err) {
          console.error('Failed to load user orders:', err);
        }
      };
      loadUserOrders();
    }
  }, [isAuthenticated]);

  const handleLookup = async (idToLook) => {
    const cleanId = (idToLook || searchOrderId).trim();
    if (!cleanId) return;

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await orderService.getOrderById(cleanId);
      setSearchedOrder(res.data);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || `No order found with ID "${cleanId}". Please check the ID.`);
      setSearchedOrder(null);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm(`Are you sure you want to cancel order ${orderId}?`)) return;
    try {
      const res = await orderService.cancelOrder(orderId);
      setSearchedOrder(res.data);
      setMyOrders((prev) => prev.map((o) => (o.id === orderId ? res.data : o)));
      alert('Order cancelled successfully.');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to cancel order.');
    }
  };

  const getStepIndex = (status) => {
    switch (status) {
      case 'pending': return 1;
      case 'confirmed': return 2;
      case 'processing': return 2;
      case 'dispatched': return 3;
      case 'ready_for_pickup': return 3;
      case 'delivered': return 4;
      case 'cancelled': return -1;
      default: return 1;
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      
      {/* Header & Order Lookup */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm text-center space-y-4">
        <h1 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 tracking-tight">
          Track Your Order
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
          Enter your unique Chetan Stationers Order ID (e.g., <strong className="font-mono text-slate-700">CS-20261116-XXXX</strong>) to check packing, dispatch, or pickup readiness.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleLookup();
          }}
          className="relative max-w-md mx-auto"
        >
          <input
            type="text"
            value={searchOrderId}
            onChange={(e) => setSearchOrderId(e.target.value.toUpperCase())}
            placeholder="Enter Order ID..."
            className="w-full pl-10 pr-24 py-3 rounded-full border border-slate-300 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <button
            type="submit"
            disabled={loading}
            className="absolute right-1.5 top-1.5 px-4 py-1.5 bg-stationer-amber hover:bg-stationer-gold text-white font-bold text-xs rounded-full shadow-sm transition-all"
          >
            {loading ? 'Searching...' : 'Track'}
          </button>
        </form>

        {errorMsg && (
          <p className="text-xs text-rose-600 font-semibold pt-2">{errorMsg}</p>
        )}
      </div>

      {/* Searched Order Card & Visual Timeline */}
      {searchedOrder && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <span className="text-xs text-slate-400 font-medium">Order Reference</span>
              <p className="text-xl font-mono font-black text-stationer-navy">{searchedOrder.id}</p>
              <p className="text-xs text-slate-500">
                Booked on {new Date(searchedOrder.created_at).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                searchedOrder.order_status === 'delivered'
                  ? 'bg-emerald-100 text-emerald-800'
                  : searchedOrder.order_status === 'cancelled'
                  ? 'bg-rose-100 text-rose-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                Status: {searchedOrder.order_status.replace('_', ' ')}
              </span>

              {['pending', 'confirmed'].includes(searchedOrder.order_status) && (
                <button
                  onClick={() => handleCancelOrder(searchedOrder.id)}
                  className="px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* Stepper Timeline */}
          {searchedOrder.order_status !== 'cancelled' ? (
            <div className="py-4">
              <div className="grid grid-cols-4 gap-2 text-center relative">
                
                {/* Step 1 */}
                <div className="space-y-1.5">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center mx-auto text-xs font-bold ${
                    getStepIndex(searchedOrder.order_status) >= 1 ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    1
                  </div>
                  <p className="text-xs font-bold text-slate-800">Order Placed</p>
                  <p className="text-[10px] text-slate-400 hidden sm:block">Received at shop</p>
                </div>

                {/* Step 2 */}
                <div className="space-y-1.5">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center mx-auto text-xs font-bold ${
                    getStepIndex(searchedOrder.order_status) >= 2 ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    2
                  </div>
                  <p className="text-xs font-bold text-slate-800">Confirmed</p>
                  <p className="text-[10px] text-slate-400 hidden sm:block">Inventory reserved</p>
                </div>

                {/* Step 3 */}
                <div className="space-y-1.5">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center mx-auto text-xs font-bold ${
                    getStepIndex(searchedOrder.order_status) >= 3 ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    3
                  </div>
                  <p className="text-xs font-bold text-slate-800">
                    {searchedOrder.fulfilment_type === 'pickup' ? 'Ready for Pickup' : 'Dispatched'}
                  </p>
                  <p className="text-[10px] text-slate-400 hidden sm:block">
                    {searchedOrder.fulfilment_type === 'pickup' ? 'At Talegaon counter' : 'On delivery bike'}
                  </p>
                </div>

                {/* Step 4 */}
                <div className="space-y-1.5">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center mx-auto text-xs font-bold ${
                    getStepIndex(searchedOrder.order_status) >= 4 ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    4
                  </div>
                  <p className="text-xs font-bold text-slate-800">Delivered</p>
                  <p className="text-[10px] text-slate-400 hidden sm:block">Completed</p>
                </div>

              </div>
            </div>
          ) : (
            <div className="p-4 bg-rose-50 rounded-2xl border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
              <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>This order has been cancelled. Inventory has been restored to the shop catalogue.</span>
            </div>
          )}

          {/* Fulfilment Box & Invoice Button */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1.5">
              <p className="font-bold text-slate-800">
                {searchedOrder.fulfilment_type === 'pickup' ? '🏪 Pickup Address:' : '🚚 Delivery Address:'}
              </p>
              <p className="text-slate-600">
                {searchedOrder.fulfilment_type === 'pickup'
                  ? 'Chetan Stationers, F-1, Shrirang Vihar, Talegaon Dabhade, Pune 410506 (Ph: +91 78409 73494)'
                  : `${searchedOrder.delivery_address}, ${searchedOrder.city} - ${searchedOrder.pin_code}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInvoiceOrder(searchedOrder)}
              className="shrink-0 px-4 py-2.5 bg-stationer-navy hover:bg-slate-800 text-white font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Print GST Invoice</span>
            </button>
          </div>
        </div>
      )}

      {invoiceOrder && (
        <GstInvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}

      {/* Logged in customer's order history */}
      {isAuthenticated && myOrders.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-serif font-bold text-slate-900">Your Recent Orders</h2>
          <div className="space-y-3">
            {myOrders.map((ord) => (
              <div
                key={ord.id}
                onClick={() => setSearchedOrder(ord)}
                className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-amber-400 cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-stationer-navy text-sm">{ord.id}</span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      • {new Date(ord.created_at).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {ord.items?.length || 0} item(s) • Total: <strong>₹{ord.total_amount.toFixed(2)}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                    ord.order_status === 'delivered' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {ord.order_status}
                  </span>
                  <span className="text-xs text-stationer-amber font-semibold flex items-center gap-1">
                    <span>View</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}

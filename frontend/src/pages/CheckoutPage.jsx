import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { 
  Store, Truck, ShieldCheck, CreditCard, AlertCircle, 
  ArrowLeft, CheckCircle2, Loader2, MapPin, Banknote 
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { orderService, paymentService } from '../services/api';
import RazorpayModal from '../components/RazorpayModal';

export default function CheckoutPage() {
  const { cartItems, subtotal, clearCart } = useCart();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const initialCoupon = location.state?.couponCode || '';

  // Form State
  const [customerName, setCustomerName] = useState(user?.full_name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone_number || '');
  const [fulfilmentType, setFulfilmentType] = useState('delivery'); // 'delivery' or 'pickup'
  const [addressLine, setAddressLine] = useState('');
  const [landmark, setLandmark] = useState('');
  const [pinCode, setPinCode] = useState('410506');
  const [city, setCity] = useState('Talegaon Dabhade');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('razorpay'); // 'razorpay', 'cod', or 'store_pay'
  const [couponCode, setCouponCode] = useState(initialCoupon);
  const [paymentConfig, setPaymentConfig] = useState({
    razorpay_configured: true,
    cod_enabled: true,
    store_pay_enabled: true,
  });

  // Fetch non-secret payment configuration from backend
  useEffect(() => {
    paymentService.getConfig()
      .then((res) => {
        if (res.data) {
          setPaymentConfig(res.data);
          if (!res.data.razorpay_configured && res.data.cod_enabled) {
            setPaymentMethod('cod');
          }
        }
      })
      .catch(() => {});
  }, []);

  // Keep payment method compatible when switching between Home Delivery and Store Pickup
  useEffect(() => {
    if (fulfilmentType === 'delivery' && paymentMethod === 'store_pay') {
      setPaymentMethod(paymentConfig.razorpay_configured ? 'razorpay' : 'cod');
    } else if (fulfilmentType === 'pickup' && paymentMethod === 'cod') {
      setPaymentMethod('store_pay');
    }
  }, [fulfilmentType, paymentMethod, paymentConfig.razorpay_configured]);

  // Flow State
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [rzpData, setRzpData] = useState(null);

  // Sync user info if loaded
  useEffect(() => {
    if (user) {
      if (!customerName) setCustomerName(user.full_name);
      if (!customerEmail) setCustomerEmail(user.email);
      if (!customerPhone && user.phone_number) setCustomerPhone(user.phone_number);
    }
  }, [user]);

  if (cartItems.length === 0 && !rzpData) {
    return (
      <div className="max-w-md mx-auto py-20 text-center space-y-4">
        <p className="text-slate-600">Your cart is empty. Please add items before checking out.</p>
        <Link to="/products" className="inline-block px-5 py-2.5 bg-stationer-navy text-white rounded-xl text-xs font-bold">
          Go to Shop
        </Link>
      </div>
    );
  }

  // Delivery charge calculation
  const freeThreshold = 499;
  const isFreeDelivery = fulfilmentType === 'pickup' || subtotal >= freeThreshold;
  const deliveryCharge = isFreeDelivery ? 0 : 40;
  const estimatedTotal = subtotal + deliveryCharge;

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim()) {
      setErrorMsg('Please enter your full name, email, and mobile number.');
      return;
    }

    if (fulfilmentType === 'delivery' && (!addressLine.trim() || !pinCode.trim())) {
      setErrorMsg('Please provide your complete delivery address and PIN code.');
      return;
    }

    setLoading(true);
    try {
      // 1. Create order on backend
      const orderPayload = {
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim(),
        customer_phone: customerPhone.trim(),
        fulfilment_type: fulfilmentType,
        delivery_address: fulfilmentType === 'delivery' ? `${addressLine.trim()}${landmark ? `, Near ${landmark.trim()}` : ''}` : null,
        city: city,
        state: 'Maharashtra',
        pin_code: fulfilmentType === 'delivery' ? pinCode.trim() : '410506',
        order_notes: orderNotes.trim() || null,
        coupon_code: couponCode.trim() || null,
        payment_method: paymentMethod,
        items: cartItems.map((it) => ({
          product_id: it.id,
          quantity: it.quantity,
        })),
      };

      const orderRes = await orderService.createOrder(orderPayload);
      const createdOrder = orderRes.data;

      // 2. If Payment Method is "store_pay" (Pay at Shop) or "cod" (Cash on Delivery)
      if (paymentMethod === 'store_pay' || paymentMethod === 'cod') {
        clearCart();
        navigate(`/order-success/${createdOrder.id}`);
        return;
      }

      // 3. If Payment Method is "razorpay" -> Request backend to create Razorpay Order
      const rzpRes = await paymentService.createRazorpayOrder(createdOrder.id);
      setRzpData(rzpRes.data);
    } catch (err) {
      console.error('Order creation error:', err);
      setErrorMsg(err.response?.data?.detail || 'Failed to place order. Please check stock or contact us.');
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = (confirmedOrder) => {
    clearCart();
    setRzpData(null);
    navigate(`/order-success/${confirmedOrder.id}`);
  };

  const handlePaymentFailure = (error) => {
    setErrorMsg('Payment verification failed. Please try again or choose Store Pickup.');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Page Title */}
      <div>
        <Link to="/cart" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-amber-600 mb-2">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Shopping Cart</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 tracking-tight">
          Checkout & Digital Payment
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Chetan Stationers, F-1, Shrirang Vihar, Talegaon Dabhade
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3 text-rose-800 text-xs sm:text-sm font-medium">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Form: Customer & Fulfilment */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Step 1: Customer Info */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <h2 className="font-serif font-bold text-base text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-stationer-navy text-white text-xs flex items-center justify-center font-bold">1</span>
              <span>Customer Information</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Anand Kulkarni"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="e.g. anand@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Mobile / WhatsApp Number *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 78409 73494"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Fulfilment Method */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <h2 className="font-serif font-bold text-base text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-stationer-navy text-white text-xs flex items-center justify-center font-bold">2</span>
              <span>Fulfilment Options</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`p-4 rounded-2xl border cursor-pointer flex flex-col justify-between transition-all ${
                  fulfilmentType === 'delivery'
                    ? 'border-amber-500 bg-amber-50/40 ring-1 ring-amber-500'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Truck className="w-5 h-5 text-amber-600" />
                    <span className="font-bold text-xs sm:text-sm text-slate-800">Home Delivery</span>
                  </div>
                  <input
                    type="radio"
                    name="fulfilment"
                    checked={fulfilmentType === 'delivery'}
                    onChange={() => setFulfilmentType('delivery')}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-2">
                  Doorstep delivery in Talegaon Dabhade, Somatne, Urse & Vadgaon. Free above ₹499.
                </p>
              </label>

              <label
                className={`p-4 rounded-2xl border cursor-pointer flex flex-col justify-between transition-all ${
                  fulfilmentType === 'pickup'
                    ? 'border-amber-500 bg-amber-50/40 ring-1 ring-amber-500'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Store className="w-5 h-5 text-stationer-navy" />
                    <span className="font-bold text-xs sm:text-sm text-slate-800">Store Pickup (Talegaon)</span>
                  </div>
                  <input
                    type="radio"
                    name="fulfilment"
                    checked={fulfilmentType === 'pickup'}
                    onChange={() => setFulfilmentType('pickup')}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-2">
                  Pick up ready-packed order from Chetan Stationers shop in 1 hr. <strong>₹0 Delivery Fee</strong>.
                </p>
              </label>
            </div>

            {/* Address fields if delivery */}
            {fulfilmentType === 'delivery' && (
              <div className="space-y-3 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Street Address / House No. *</label>
                  <input
                    type="text"
                    required
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    placeholder="e.g. Flat 302, Sai Residency, Station Road"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Landmark (Optional)</label>
                    <input
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="e.g. Opp. Bank of Maharashtra"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">PIN Code *</label>
                    <input
                      type="text"
                      required
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      placeholder="410506"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Special Instructions */}
            <div className="text-xs pt-2">
              <label className="font-bold text-slate-700 block mb-1">Order Notes (Optional)</label>
              <textarea
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                rows={2}
                placeholder="e.g. Call before delivery, cover books with brown paper, etc."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Step 3: Payment Method Selection */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <h2 className="font-serif font-bold text-base text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-stationer-navy text-white text-xs flex items-center justify-center font-bold">3</span>
              <span>Payment Method</span>
            </h2>

            <div className="space-y-3">
              <label
                className={`p-4 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                  paymentMethod === 'razorpay'
                    ? 'border-amber-500 bg-amber-50/40 ring-1 ring-amber-500'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <CreditCard className="w-5 h-5 text-stationer-navy" />
                  <div>
                    <strong className="text-xs sm:text-sm text-slate-900 block">
                      Pay Online via Razorpay (UPI, QR, Google Pay, PhonePe, Cards, NetBanking)
                    </strong>
                    <span className="text-[11px] text-slate-500">
                      {paymentConfig.razorpay_configured
                        ? 'Instant payment verification, 100% secure Razorpay checkout.'
                        : 'Live Razorpay keys pending setup — choose Cash on Delivery or Pay at Shop meanwhile.'}
                    </span>
                  </div>
                </div>
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="text-amber-600 focus:ring-amber-500"
                />
              </label>

              {fulfilmentType === 'delivery' && paymentConfig.cod_enabled && (
                <label
                  className={`p-4 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                    paymentMethod === 'cod'
                      ? 'border-amber-500 bg-amber-50/40 ring-1 ring-amber-500'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Banknote className="w-5 h-5 text-emerald-600" />
                    <div>
                      <strong className="text-xs sm:text-sm text-slate-900 block">
                        Cash on Delivery (COD — Cash or UPI at Doorstep)
                      </strong>
                      <span className="text-[11px] text-slate-500">
                        Pay cash or scan UPI QR when your books are delivered in Talegaon.
                      </span>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                </label>
              )}

              {fulfilmentType === 'pickup' && paymentConfig.store_pay_enabled && (
                <label
                  className={`p-4 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                    paymentMethod === 'store_pay'
                      ? 'border-amber-500 bg-amber-50/40 ring-1 ring-amber-500'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Store className="w-5 h-5 text-amber-600" />
                    <div>
                      <strong className="text-xs sm:text-sm text-slate-900 block">
                        Pay Cash / UPI at Shop on Pickup
                      </strong>
                      <span className="text-[11px] text-slate-500">
                        Pay directly when collecting your books at Chetan Stationers shop.
                      </span>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'store_pay'}
                    onChange={() => setPaymentMethod('store_pay')}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Right Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-5 sticky top-28">
            <h2 className="font-serif font-bold text-slate-900 text-lg">Order Items ({cartItems.length})</h2>

            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs pr-1">
              {cartItems.map((item) => {
                const itemPrice = item.discounted_price && item.discounted_price > 0 ? item.discounted_price : item.price;
                return (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">{item.title}</p>
                      <p className="text-slate-500">Qty: {item.quantity} × ₹{itemPrice.toFixed(0)}</p>
                    </div>
                    <span className="font-serif font-bold text-slate-900">
                      ₹{(itemPrice * item.quantity).toFixed(0)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery Charge</span>
                <span>
                  {isFreeDelivery ? (
                    <span className="text-emerald-600 font-bold">FREE</span>
                  ) : (
                    <span>₹{deliveryCharge.toFixed(2)}</span>
                  )}
                </span>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-between items-baseline">
                <span className="font-serif font-bold text-slate-900 text-base">Total Payable</span>
                <span className="font-serif font-black text-2xl text-stationer-navy">
                  ₹{estimatedTotal.toFixed(2)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 px-4 bg-stationer-amber hover:bg-stationer-gold text-white font-bold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Preparing Order...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {paymentMethod === 'razorpay'
                      ? 'Pay Online via Razorpay'
                      : paymentMethod === 'cod'
                      ? 'Place Cash on Delivery Order'
                      : 'Confirm Store Pickup Order'}
                  </span>
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>100% Encrypted & Authenticated Order System</span>
            </div>
          </div>
        </div>
      </form>

      {/* Razorpay Checkout Modal / Simulator */}
      {rzpData && (
        <RazorpayModal
          rzpData={rzpData}
          onPaymentSuccess={handlePaymentSuccess}
          onPaymentFailure={handlePaymentFailure}
          onClose={() => setRzpData(null)}
        />
      )}
    </div>
  );
}

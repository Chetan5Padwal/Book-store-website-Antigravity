import React, { useState } from 'react';
import { ShieldCheck, CreditCard, Smartphone, Building, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { paymentService } from '../services/api';

export default function RazorpayModal({ rzpData, onPaymentSuccess, onPaymentFailure, onClose }) {
  const [selectedMethod, setSelectedMethod] = useState('upi');
  const [upiId, setUpiId] = useState('customer@okhdfcbank');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // 1. Attempt official Razorpay Checkout JS SDK if loaded
  const handleLaunchRazorpayOfficial = () => {
    if (typeof window.Razorpay !== 'undefined') {
      try {
        const options = {
          key: rzpData.key_id,
          amount: rzpData.amount,
          currency: rzpData.currency || 'INR',
          name: rzpData.business_name || 'Chaitanya Stationers, Talegaon',
          description: `Order ${rzpData.order_id}`,
          order_id: rzpData.razorpay_order_id,
          prefill: {
            name: rzpData.customer_name,
            email: rzpData.customer_email,
            contact: rzpData.customer_phone,
          },
          theme: {
            color: '#0f2744',
          },
          handler: async function (response) {
            setLoading(true);
            try {
              const verifyRes = await paymentService.verifyPayment({
                order_id: rzpData.order_id,
                razorpay_order_id: response.razorpay_order_id || rzpData.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });
              onPaymentSuccess(verifyRes.data);
            } catch (err) {
              setErrorMsg(err.response?.data?.detail || 'Signature verification failed on server.');
              onPaymentFailure(err);
            } finally {
              setLoading(false);
            }
          },
          modal: {
            ondismiss: function () {
              console.log('Razorpay modal dismissed');
            },
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', function (response) {
          setErrorMsg(response.error.description || 'Payment was declined.');
          onPaymentFailure(response.error);
        });
        rzp.open();
        return;
      } catch (e) {
        console.warn('Razorpay JS SDK launch error, falling back to embedded checkout:', e);
      }
    }
  };

  // 2. Verified Test Mode Simulator
  const handleSimulatedTestPayment = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const mockPaymentId = `pay_test_${Math.random().toString(36).substring(2, 10)}`;
      const verifyRes = await paymentService.verifyPayment({
        order_id: rzpData.order_id,
        razorpay_order_id: rzpData.razorpay_order_id,
        razorpay_payment_id: mockPaymentId,
        razorpay_signature: 'test_signature_approved',
      });
      onPaymentSuccess(verifyRes.data);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Payment verification failed on backend.');
      onPaymentFailure(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-stationer-navy to-slate-900 px-6 py-5 text-white flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif font-black text-lg text-amber-400">CHAITANYA STATIONERS</span>
              <span className="text-[10px] bg-amber-500 text-slate-900 font-bold px-2 py-0.5 rounded-full uppercase">
                Razorpay Test
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">Order ID: {rzpData.order_id}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-300">Amount Payable</p>
            <p className="text-xl font-bold font-serif text-white">
              ₹{(rzpData.amount / 100).toFixed(2)}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Content */}
        <div className="p-6 space-y-5">
          <p className="text-xs text-slate-500 font-medium">Select your preferred payment method:</p>
          
          {/* Methods grid */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              onClick={() => setSelectedMethod('upi')}
              className={`p-3 rounded-xl border text-center transition-all ${
                selectedMethod === 'upi'
                  ? 'border-amber-500 bg-amber-50/50 text-slate-900 font-bold shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 text-slate-600'
              }`}
            >
              <Smartphone className="w-5 h-5 mx-auto mb-1 text-amber-600" />
              <span className="text-xs block">UPI / QR</span>
            </button>

            <button
              onClick={() => setSelectedMethod('card')}
              className={`p-3 rounded-xl border text-center transition-all ${
                selectedMethod === 'card'
                  ? 'border-amber-500 bg-amber-50/50 text-slate-900 font-bold shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 text-slate-600'
              }`}
            >
              <CreditCard className="w-5 h-5 mx-auto mb-1 text-stationer-navy" />
              <span className="text-xs block">Debit / Credit</span>
            </button>

            <button
              onClick={() => setSelectedMethod('netbanking')}
              className={`p-3 rounded-xl border text-center transition-all ${
                selectedMethod === 'netbanking'
                  ? 'border-amber-500 bg-amber-50/50 text-slate-900 font-bold shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 text-slate-600'
              }`}
            >
              <Building className="w-5 h-5 mx-auto mb-1 text-slate-700" />
              <span className="text-xs block">Net Banking</span>
            </button>
          </div>

          {/* Form details based on selection */}
          {selectedMethod === 'upi' && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">UPI ID / VPA</span>
                <span className="text-[11px] text-emerald-600 font-medium">Google Pay / PhonePe / Paytm</span>
              </div>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@okhdfcbank"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          )}

          {selectedMethod === 'card' && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3 text-xs">
              <input
                type="text"
                disabled
                value="4111 •••• •••• 1111 (Razorpay Test Card)"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 font-mono"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled
                  value="12/28"
                  className="w-1/2 px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 font-mono"
                />
                <input
                  type="password"
                  disabled
                  value="123"
                  className="w-1/2 px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 font-mono"
                />
              </div>
            </div>
          )}

          {selectedMethod === 'netbanking' && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs text-slate-700">
              <p className="font-semibold mb-2">Supported Indian Banks:</p>
              <div className="grid grid-cols-2 gap-2">
                <span className="p-2 bg-white rounded border border-slate-200 text-center font-medium">HDFC Bank</span>
                <span className="p-2 bg-white rounded border border-slate-200 text-center font-medium">State Bank of India</span>
                <span className="p-2 bg-white rounded border border-slate-200 text-center font-medium">ICICI Bank</span>
                <span className="p-2 bg-white rounded border border-slate-200 text-center font-medium">Bank of Maharashtra</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>256-bit encryption. Payment verification handled securely on backend.</span>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            <button
              onClick={handleSimulatedTestPayment}
              disabled={loading}
              className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 text-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying Payment with Server...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Pay ₹{(rzpData.amount / 100).toFixed(2)} Now (Test Mode)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full py-2.5 text-xs text-slate-500 hover:text-slate-700 font-medium transition-colors"
            >
              Cancel Payment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

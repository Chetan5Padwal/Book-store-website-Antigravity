import React, { useEffect, useState, useRef } from 'react';
import { ShieldCheck, AlertCircle, Loader2, ExternalLink } from 'lucide-react';
import { paymentService } from '../services/api';

/**
 * Production Razorpay Checkout Integration
 * Launches official Razorpay Checkout JS (UPI, UPI QR, GPay/PhonePe/Paytm, Cards, NetBanking)
 * and verifies payment cryptographically on the backend before confirming the order.
 */
export default function RazorpayModal({ rzpData, onPaymentSuccess, onPaymentFailure, onClose }) {
  const [statusText, setStatusText] = useState('Opening secure Razorpay checkout...');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const launchedRef = useRef(false);

  const launchRazorpayCheckout = () => {
    setErrorMsg('');

    if (typeof window.Razorpay === 'undefined') {
      setErrorMsg(
        'Razorpay Checkout script failed to load. Please check your internet connection and try again.'
      );
      return;
    }

    if (!rzpData?.key_id || !rzpData?.razorpay_order_id) {
      setErrorMsg('Payment session could not be initialized. Please retry or choose Cash on Delivery.');
      return;
    }

    try {
      setStatusText('Complete your payment in the Razorpay window...');
      const options = {
        key: rzpData.key_id,
        amount: rzpData.amount,
        currency: rzpData.currency || 'INR',
        name: rzpData.business_name || 'Chetan Stationers, Talegaon',
        description: `Order ${rzpData.order_id}`,
        order_id: rzpData.razorpay_order_id,
        prefill: {
          name: rzpData.customer_name || '',
          email: rzpData.customer_email || '',
          contact: rzpData.customer_phone || '',
        },
        notes: {
          order_id: rzpData.order_id,
        },
        theme: {
          color: '#0f2744',
        },
        handler: async function (response) {
          setVerifying(true);
          setStatusText('Verifying payment securely with server...');
          try {
            const verifyRes = await paymentService.verifyPayment({
              order_id: rzpData.order_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            onPaymentSuccess(verifyRes.data);
          } catch (err) {
            const msg =
              err.response?.data?.detail ||
              'Server could not verify the payment signature. If money was debited, it will be confirmed via webhook or refunded automatically.';
            setErrorMsg(msg);
            onPaymentFailure(err);
          } finally {
            setVerifying(false);
          }
        },
        modal: {
          ondismiss: function () {
            if (!verifying) {
              setStatusText('Razorpay window was closed before completing payment.');
            }
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        const msg = response?.error?.description || 'Payment was declined by your bank or UPI app.';
        setErrorMsg(msg);
        onPaymentFailure(response?.error);
      });
      rzp.open();
    } catch (e) {
      console.error('Razorpay checkout launch error:', e);
      setErrorMsg('Could not open Razorpay Checkout. Please retry or choose another payment option.');
    }
  };

  useEffect(() => {
    if (!launchedRef.current) {
      launchedRef.current = true;
      launchRazorpayCheckout();
    }
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-stationer-navy to-slate-900 px-6 py-5 text-white flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif font-black text-lg text-amber-400">CHETAN STATIONERS</span>
              <span className="text-[10px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded-full uppercase">
                Razorpay
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">Order ID: {rzpData.order_id}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-300">Amount</p>
            <p className="text-xl font-bold font-serif text-white">
              ₹{(rzpData.amount / 100).toFixed(2)}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {errorMsg ? (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
              <Loader2 className={`w-5 h-5 text-stationer-navy shrink-0 ${verifying ? 'animate-spin' : ''}`} />
              <span className="font-medium">{statusText}</span>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              UPI, UPI QR, Google Pay, PhonePe, Paytm, Cards & NetBanking secured by Razorpay with server-side signature verification.
            </span>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={launchRazorpayCheckout}
              disabled={verifying}
              className="w-full py-3.5 px-4 bg-stationer-navy hover:bg-slate-800 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-60"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open Razorpay Checkout (₹{(rzpData.amount / 100).toFixed(2)})</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={verifying}
              className="w-full py-2.5 text-xs text-slate-500 hover:text-slate-700 font-medium transition-colors"
            >
              Cancel & Choose Another Method
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

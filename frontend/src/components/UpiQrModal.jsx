import React, { useEffect, useState, useRef } from 'react';
import { QrCode, X, CheckCircle2, Smartphone, RefreshCw, ShieldCheck, Radio } from 'lucide-react';
import { deliveryService } from '../services/api';
import { playPaymentReceivedSound, playOrderDeliveredSound } from '../utils/soundEffects';

/**
 * Locked Doorstep / Counter UPI QR Generator with Live Real-Time Payment Confirmation
 * - Generates exact-amount QR strictly on the server (Store UPI ID is never visible or editable).
 * - Automatically polls every 3 seconds for real-time payment confirmation:
 *     1. Razorpay Dynamic UPI QR: auto-verifies bank payment & captures 12-digit UPI UTR.
 *     2. Direct Bank UPI QR fallback: auto-detects immediately when Shop Admin marks Paid.
 * - Plays loud chime + vibrates phone + displays unmistakable green "PAYMENT RECEIVED!" screen.
 */
export default function UpiQrModal({ order, onConfirmPaid, onPaymentAutoConfirmed, onClose }) {
  const [qrObjectUrl, setQrObjectUrl] = useState(null);
  const [qrMode, setQrMode] = useState('direct_upi'); // 'razorpay_verified' | 'direct_upi'
  const [loadingQr, setLoadingQr] = useState(true);
  const [qrError, setQrError] = useState('');
  const [upiUtr, setUpiUtr] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [checkingNow, setCheckingNow] = useState(false);
  const [paidReceipt, setPaidReceipt] = useState(null);
  const celebratedRef = useRef(false);

  const triggerPaymentCelebration = (receipt) => {
    if (celebratedRef.current) return;
    celebratedRef.current = true;
    setPaidReceipt(receipt);
    try {
      playPaymentReceivedSound(true);
      setTimeout(() => playOrderDeliveredSound(true), 380);
    } catch (_) {}
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([200, 100, 200, 100, 300]);
      }
    } catch (_) {}
    if (onPaymentAutoConfirmed) {
      onPaymentAutoConfirmed(receipt);
    }
  };

  const loadLockedQr = async () => {
    if (!order?.id) return;
    setLoadingQr(true);
    setQrError('');
    try {
      const res = await deliveryService.getOrderUpiQr(order.id);
      const modeHeader = (res.headers?.['x-qr-mode'] || '').toLowerCase();
      if (modeHeader === 'razorpay_verified') {
        setQrMode('razorpay_verified');
      } else {
        setQrMode('direct_upi');
      }
      const blobUrl = URL.createObjectURL(res.data);
      setQrObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return blobUrl;
      });
    } catch (err) {
      setQrError(err.response?.data?.detail || 'Could not load payment QR. Tap Retry.');
    } finally {
      setLoadingQr(false);
    }
  };

  const checkLivePaymentStatus = async (manual = false) => {
    if (!order?.id || celebratedRef.current) return;
    if (manual) setCheckingNow(true);
    try {
      const res = await deliveryService.getOrderUpiQrStatus(order.id);
      const data = res.data || {};
      if (data.qr_mode === 'razorpay_verified') {
        setQrMode('razorpay_verified');
      }
      if (data.paid) {
        triggerPaymentCelebration({
          amount: Number(data.amount ?? order.total_amount ?? 0),
          upi_utr: data.upi_utr || '',
          paid_by_vpa: data.paid_by_vpa || '',
          verified_by: data.verified_by || 'razorpay',
          order_status: data.order_status || 'delivered',
        });
      }
    } catch (_) {
      // Silent retry on next 3-second poll
    } finally {
      if (manual) setCheckingNow(false);
    }
  };

  useEffect(() => {
    // Permanently wipe any legacy locally cached UPI ID
    try {
      localStorage.removeItem('cs_store_upi_id');
    } catch (_) {}

    celebratedRef.current = false;
    setPaidReceipt(null);
    loadLockedQr();

    return () => {
      setQrObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [order?.id]);

  // Live 3-second polling for real-time payment update on delivery boy's phone
  useEffect(() => {
    if (!order?.id || paidReceipt) return;
    const interval = setInterval(() => {
      checkLivePaymentStatus(false);
    }, 3000);
    return () => clearInterval(interval);
  }, [order?.id, paidReceipt]);

  if (!order) return null;

  const amountStr = Number(order.total_amount || 0).toFixed(2);

  const handleMarkPaidClick = async () => {
    if (!onConfirmPaid) {
      onClose();
      return;
    }
    setConfirming(true);
    try {
      await onConfirmPaid(order, 'upi_qr', upiUtr.trim());
      triggerPaymentCelebration({
        amount: Number(order.total_amount || 0),
        upi_utr: upiUtr.trim(),
        verified_by: 'manual',
        order_status: 'delivered',
      });
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200">
        {paidReceipt ? (
          /* ---------------- LIVE PAYMENT RECEIVED RECEIPT SCREEN ---------------- */
          <div>
            <div className="bg-gradient-to-br from-emerald-600 to-teal-700 px-6 py-7 text-center text-white space-y-2">
              <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center mx-auto ring-4 ring-white/30">
                <CheckCircle2 className="w-10 h-10 text-white" />
              </div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-100">
                {paidReceipt.verified_by === 'razorpay'
                  ? 'Auto-Verified by Razorpay UPI'
                  : paidReceipt.verified_by === 'shop'
                  ? 'Confirmed by Chetan Stationers'
                  : 'UPI Payment Recorded'}
              </p>
              <h3 className="font-serif font-black text-2xl tracking-tight">PAYMENT RECEIVED!</h3>
              <p className="text-4xl font-serif font-black text-white pt-1">
                ₹{Number(paidReceipt.amount).toFixed(2)}
              </p>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1.5 text-left">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Order ID</span>
                  <span className="font-mono font-bold text-slate-900">{order.id}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Customer</span>
                  <span className="font-bold text-slate-900 truncate">{order.customer_name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Payment Mode</span>
                  <span className="font-bold text-emerald-800">UPI QR (PAID)</span>
                </div>
                {paidReceipt.upi_utr && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">UPI UTR / Ref</span>
                    <span className="font-mono font-bold text-indigo-800">{paidReceipt.upi_utr}</span>
                  </div>
                )}
                {paidReceipt.paid_by_vpa && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Paid From</span>
                    <span className="font-mono text-slate-700 truncate">{paidReceipt.paid_by_vpa}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 pt-1 border-t border-emerald-200/70">
                  <span className="text-slate-500">Order Status</span>
                  <span className="font-bold uppercase text-emerald-700">
                    {paidReceipt.order_status || 'DELIVERED'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md transition-all"
              >
                Done — Back to Orders
              </button>
            </div>
          </div>
        ) : (
          /* ---------------- LOCKED QR SCANNER + LIVE POLLING SCREEN ---------------- */
          <>
            {/* Header */}
            <div className="bg-gradient-to-r from-stationer-navy to-slate-900 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="font-serif font-bold text-sm">Chetan Stationers • Scan &amp; Pay</h3>
                  <p className="text-[11px] text-slate-300 font-mono">{order.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 text-center space-y-3.5">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl py-2.5 px-4">
                <p className="text-[11px] font-semibold text-amber-800 uppercase tracking-wider">
                  Exact Amount to Collect
                </p>
                <p className="text-3xl font-serif font-black text-stationer-navy mt-0.5">
                  ₹{amountStr}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5 truncate">
                  Customer: <strong>{order.customer_name}</strong>
                </p>
              </div>

              {/* Scannable Locked QR Box (No UPI ID shown or editable) */}
              <div className="inline-flex flex-col items-center p-3 bg-white border-2 border-stationer-navy/15 rounded-2xl shadow-inner min-h-[250px] justify-center">
                {loadingQr ? (
                  <div className="w-56 h-56 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
                    <RefreshCw className="w-6 h-6 animate-spin text-stationer-navy" />
                    <span>Generating verified QR...</span>
                  </div>
                ) : qrError ? (
                  <div className="w-56 h-56 flex flex-col items-center justify-center gap-3 text-xs text-rose-600 px-3">
                    <p>{qrError}</p>
                    <button
                      type="button"
                      onClick={loadLockedQr}
                      className="px-4 py-2 rounded-xl bg-stationer-navy text-white font-bold flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry QR</span>
                    </button>
                  </div>
                ) : (
                  <img
                    src={qrObjectUrl}
                    alt={`Verified UPI QR for Order ${order.id}`}
                    className="w-56 h-56 object-contain rounded-lg select-none pointer-events-none"
                    draggable={false}
                  />
                )}
                <p className="text-[11px] font-semibold text-emerald-700 mt-2 flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Scan with GPay • PhonePe • Paytm • BHIM</span>
                </p>
              </div>

              {/* Live Auto-Check Status Bar */}
              <div
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[11px] font-semibold border ${
                  qrMode === 'razorpay_verified'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-blue-50 border-blue-200 text-blue-800'
                }`}
              >
                <div className="flex items-center gap-1.5 text-left">
                  <Radio className="w-3.5 h-3.5 animate-pulse shrink-0" />
                  <span>
                    {qrMode === 'razorpay_verified'
                      ? 'Auto-Verify Live • Waiting for UPI payment...'
                      : 'Live Sync Active • Waiting for payment...'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => checkLivePaymentStatus(true)}
                  disabled={checkingNow}
                  className="px-2 py-1 rounded-lg bg-white/80 hover:bg-white border border-current/20 text-[10px] font-bold shrink-0"
                >
                  {checkingNow ? 'Checking...' : 'Check Now'}
                </button>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Verified Official Chetan Stationers QR (Amount Locked)</span>
              </div>

              {/* Optional UTR / UPI Ref Input + Confirm Collected Button */}
              {order.payment_status !== 'paid' && onConfirmPaid && (
                <div className="space-y-2 pt-1">
                  <div className="text-left">
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      UPI UTR / Ref No. <span className="font-normal text-slate-400">(Auto-filled if Razorpay QR, else optional)</span>
                    </label>
                    <input
                      type="text"
                      value={upiUtr}
                      onChange={(e) => setUpiUtr(e.target.value)}
                      placeholder="e.g. 435012345678 (from customer receipt)"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleMarkPaidClick}
                    disabled={confirming || loadingQr}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{confirming ? 'Updating...' : 'Payment Received via UPI — Mark Paid'}</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

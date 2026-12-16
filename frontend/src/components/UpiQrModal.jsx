import React, { useEffect, useState } from 'react';
import { QrCode, X, CheckCircle2, Smartphone, RefreshCw, ShieldCheck } from 'lucide-react';
import { deliveryService } from '../services/api';
import { playPaymentReceivedSound } from '../utils/soundEffects';

/**
 * Locked Doorstep / Counter Normal UPI QR Generator (₹0 Gateway Fee)
 * Generates an exact-amount dynamic NPCI UPI QR code strictly on the server
 * using Chetan Stationers' locked Store UPI ID — never visible or editable
 * on the delivery boy's phone.
 */
export default function UpiQrModal({ order, onConfirmPaid, onClose }) {
  const [qrObjectUrl, setQrObjectUrl] = useState(null);
  const [loadingQr, setLoadingQr] = useState(true);
  const [qrError, setQrError] = useState('');
  const [upiUtr, setUpiUtr] = useState('');
  const [confirming, setConfirming] = useState(false);

  const loadLockedQr = async () => {
    if (!order?.id) return;
    setLoadingQr(true);
    setQrError('');
    try {
      const res = await deliveryService.getOrderUpiQr(order.id);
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

  useEffect(() => {
    // Permanently wipe any legacy locally cached UPI ID
    try {
      localStorage.removeItem('cs_store_upi_id');
    } catch (_) {}

    loadLockedQr();

    return () => {
      setQrObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [order?.id]);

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
      playPaymentReceivedSound();
      onClose();
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200">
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
        <div className="p-5 text-center space-y-4">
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

          {/* Scannable Locked Normal UPI QR Box (No UPI ID shown or editable) */}
          <div className="inline-flex flex-col items-center p-3 bg-white border-2 border-stationer-navy/15 rounded-2xl shadow-inner min-h-[260px] justify-center">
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
                className="w-56 h-56 rounded-lg select-none pointer-events-none"
                draggable={false}
              />
            )}
            <p className="text-[11px] font-semibold text-emerald-700 mt-2 flex items-center gap-1">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Scan with GPay • PhonePe • Paytm • BHIM</span>
            </p>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Verified Official Chetan Stationers QR (Amount Locked)</span>
          </div>

          {/* Optional UTR / UPI Ref Input + Confirm Collected Button */}
          {order.payment_status !== 'paid' && onConfirmPaid && (
            <div className="space-y-2.5 pt-1">
              <div className="text-left">
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  UPI UTR / Ref No. <span className="font-normal text-slate-400">(Optional)</span>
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
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{confirming ? 'Updating...' : 'Payment Received via UPI — Mark Paid'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

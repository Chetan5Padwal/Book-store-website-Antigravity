import React, { useEffect, useState } from 'react';
import { QrCode, X, CheckCircle2, Copy, Check, Smartphone, Edit3 } from 'lucide-react';
import { contactService } from '../services/api';
import { playPaymentReceivedSound } from '../utils/soundEffects';

/**
 * Dynamic Doorstep / Counter UPI QR Generator (₹0 Gateway Fee)
 * Generates an exact-amount NPCI UPI QR code (GPay, PhonePe, Paytm, BHIM)
 * for Chetan Stationers so customers scan & pay the exact order total at delivery or pickup.
 */
export default function UpiQrModal({ order, onConfirmPaid, onClose }) {
  const [upiId, setUpiId] = useState(() => localStorage.getItem('cs_store_upi_id') || '7840973494@ybl');
  const [editingUpi, setEditingUpi] = useState(false);
  const [tempUpi, setTempUpi] = useState(upiId);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    contactService
      .getInfo()
      .then((res) => {
        const serverUpi = (res.data?.upi_id || '').trim();
        if (serverUpi && !localStorage.getItem('cs_store_upi_id')) {
          setUpiId(serverUpi);
          setTempUpi(serverUpi);
        }
      })
      .catch(() => {});
  }, []);

  if (!order) return null;

  const amountStr = Number(order.total_amount || 0).toFixed(2);
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    'Chetan Stationers'
  )}&am=${amountStr}&cu=INR&tn=${encodeURIComponent(`Order ${order.id}`)}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=12&data=${encodeURIComponent(
    upiUri
  )}`;

  const handleSaveUpi = () => {
    const cleaned = tempUpi.trim();
    if (!cleaned || !cleaned.includes('@')) {
      alert('Please enter a valid UPI ID (e.g., 7840973494@ybl or chetan@okaxis).');
      return;
    }
    setUpiId(cleaned);
    localStorage.setItem('cs_store_upi_id', cleaned);
    setEditingUpi(false);
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleMarkPaidClick = async () => {
    if (!onConfirmPaid) {
      onClose();
      return;
    }
    setConfirming(true);
    try {
      await onConfirmPaid(order, 'upi_qr');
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
              <h3 className="font-serif font-bold text-sm">Doorstep UPI QR Payment</h3>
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

          {/* Scannable QR Box */}
          <div className="inline-flex flex-col items-center p-3 bg-white border-2 border-stationer-navy/15 rounded-2xl shadow-inner">
            <img
              src={qrImageUrl}
              alt={`UPI QR for Order ${order.id}`}
              className="w-56 h-56 rounded-lg"
            />
            <p className="text-[11px] font-semibold text-emerald-700 mt-2 flex items-center gap-1">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Scan with GPay • PhonePe • Paytm • BHIM</span>
            </p>
          </div>

          {/* Shop UPI ID Row */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs">
            {editingUpi ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={tempUpi}
                  onChange={(e) => setTempUpi(e.target.value)}
                  placeholder="yourshop@ybl"
                  className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleSaveUpi}
                  className="px-2.5 py-1.5 bg-stationer-navy text-white rounded-lg font-bold text-xs"
                >
                  Save
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="text-left min-w-0">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Shop UPI ID</span>
                  <span className="font-mono font-bold text-slate-800 truncate block">{upiId}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-stationer-navy"
                    title="Copy UPI ID"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTempUpi(upiId);
                      setEditingUpi(true);
                    }}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-stationer-navy"
                    title="Change Shop UPI ID"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Confirm Collected Button */}
          {order.payment_status !== 'paid' && onConfirmPaid && (
            <button
              type="button"
              onClick={handleMarkPaidClick}
              disabled={confirming}
              className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{confirming ? 'Updating...' : 'Payment Received via UPI — Mark Paid'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

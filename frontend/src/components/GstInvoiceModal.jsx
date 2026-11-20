import React, { useEffect, useState } from 'react';
import { Printer, X, FileText } from 'lucide-react';
import { contactService } from '../services/api';

function numberToIndianWords(num) {
  const n = Math.round(Number(num) || 0);
  if (n === 0) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x) => {
    if (x < 20) return ones[x];
    return `${tens[Math.floor(x / 10)]}${x % 10 ? ' ' + ones[x % 10] : ''}`.trim();
  };

  const threeDigits = (x) => {
    const h = Math.floor(x / 100);
    const rem = x % 100;
    if (h && rem) return `${ones[h]} Hundred ${twoDigits(rem)}`;
    if (h) return `${ones[h]} Hundred`;
    return twoDigits(rem);
  };

  let remaining = n;
  const parts = [];
  const crore = Math.floor(remaining / 10000000);
  remaining %= 10000000;
  const lakh = Math.floor(remaining / 100000);
  remaining %= 100000;
  const thousand = Math.floor(remaining / 1000);
  remaining %= 1000;

  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (remaining) parts.push(threeDigits(remaining));

  return `Indian Rupees ${parts.join(' ')} Only`;
}

function formatPaymentMethod(method) {
  if (method === 'razorpay') return 'Online (Razorpay UPI / Card / NetBanking)';
  if (method === 'cod') return 'Pay on Delivery (Cash / UPI QR)';
  if (method === 'store_pay') return 'Pay Cash / UPI at Shop on Pickup';
  return method || 'N/A';
}

export default function GstInvoiceModal({ order, onClose }) {
  const [storeInfo, setStoreInfo] = useState({
    store_name: 'Chetan Stationers',
    location: 'F-1, Shrirang Vihar, Talegaon Dabhade, Pune, Maharashtra 410506',
    phone: '+91 78409 73494',
    email: 'chetanstationers.talegaon@gmail.com',
    gstin: '',
    state_code: '27',
  });

  useEffect(() => {
    contactService.getInfo()
      .then((res) => {
        if (res.data) setStoreInfo((prev) => ({ ...prev, ...res.data }));
      })
      .catch(() => {});
  }, []);

  if (!order) return null;

  // Compute GST line items (Books: HSN 4901 @ 0% Exempt; Stationery: HSN 4820 @ 12% incl. = 6% CGST + 6% SGST)
  const items = (order.items || []).map((item, idx) => {
    const isStationery = item.product?.product_type === 'stationery';
    const gstRate = isStationery ? 12 : 0;
    const hsn = isStationery ? '4820' : '4901';
    const lineTotal = Number(item.total_price || item.unit_price * item.quantity || 0);
    const taxableValue = gstRate > 0 ? lineTotal / (1 + gstRate / 100) : lineTotal;
    const totalTax = lineTotal - taxableValue;
    const cgst = totalTax / 2;
    const sgst = totalTax / 2;
    return {
      idx: idx + 1,
      title: item.product_title,
      hsn,
      qty: item.quantity,
      rate: Number(item.unit_price || 0),
      gstRate,
      taxableValue,
      cgst,
      sgst,
      lineTotal,
    };
  });

  const totalTaxable = items.reduce((sum, it) => sum + it.taxableValue, 0);
  const totalCgst = items.reduce((sum, it) => sum + it.cgst, 0);
  const totalSgst = items.reduce((sum, it) => sum + it.sgst, 0);
  const invoiceNo = `INV-${order.id}`;
  const invoiceDate = order.created_at
    ? new Date(order.created_at).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN');

  const handlePrint = () => {
    const printWin = window.open('', '_blank', 'width=900,height=700');
    if (!printWin) {
      alert('Please allow pop-ups in your browser to print or save the GST Invoice PDF.');
      return;
    }

    const rowsHtml = items
      .map(
        (it) => `
        <tr>
          <td class="c">${it.idx}</td>
          <td><strong>${it.title}</strong></td>
          <td class="c">${it.hsn}</td>
          <td class="c">${it.qty}</td>
          <td class="r">₹${it.rate.toFixed(2)}</td>
          <td class="r">₹${it.taxableValue.toFixed(2)}</td>
          <td class="r">${it.gstRate ? `${it.gstRate / 2}% (₹${it.cgst.toFixed(2)})` : '0% (₹0.00)'}</td>
          <td class="r">${it.gstRate ? `${it.gstRate / 2}% (₹${it.sgst.toFixed(2)})` : '0% (₹0.00)'}</td>
          <td class="r"><strong>₹${it.lineTotal.toFixed(2)}</strong></td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>GST Tax Invoice - ${invoiceNo}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 12px; margin: 0; padding: 16px; }
    .box { border: 1.5px solid #1e293b; border-radius: 6px; overflow: hidden; }
    .hdr { background: #0f2744; color: #fff; padding: 16px 20px; display: flex; justify-content: space-between; align-items: flex-start; }
    .hdr h1 { margin: 0; font-size: 20px; color: #fbbf24; letter-spacing: 0.5px; }
    .hdr p { margin: 3px 0; font-size: 11px; color: #e2e8f0; }
    .badge { text-align: right; }
    .badge h2 { margin: 0; font-size: 16px; letter-spacing: 1px; }
    .meta { display: flex; justify-content: space-between; border-bottom: 1px solid #cbd5e1; padding: 12px 20px; background: #f8fafc; gap: 16px; }
    .meta div { flex: 1; }
    .meta p { margin: 3px 0; font-size: 11.5px; }
    table { width: 100%; border-collapse: collapse; margin-top: 0; }
    th { background: #f1f5f9; border-bottom: 1.5px solid #94a3b8; border-right: 1px solid #e2e8f0; padding: 8px 6px; font-size: 11px; text-align: left; }
    td { border-bottom: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0; padding: 7px 6px; font-size: 11px; }
    .c { text-align: center; }
    .r { text-align: right; }
    .summary { display: flex; justify-content: space-between; padding: 14px 20px; gap: 20px; border-top: 1.5px solid #94a3b8; }
    .words { flex: 1.2; font-size: 11px; }
    .totals { flex: 1; }
    .totals table td { border: none; padding: 3px 4px; }
    .grand td { border-top: 1.5px solid #0f2744 !important; font-size: 14px; font-weight: bold; padding-top: 6px !important; color: #0f2744; }
    .footer { border-top: 1px solid #cbd5e1; padding: 14px 20px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 10.5px; color: #475569; }
    .sig { text-align: right; }
    .sig-line { margin-top: 34px; border-top: 1px solid #475569; padding-top: 4px; font-weight: bold; color: #0f172a; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="box">
    <div class="hdr">
      <div>
        <h1>${storeInfo.store_name.toUpperCase()}</h1>
        <p>${storeInfo.location}</p>
        <p>Phone: ${storeInfo.phone} | Email: ${storeInfo.email}</p>
        <p><strong>GSTIN: ${storeInfo.gstin || 'Not Configured (Add STORE_GSTIN in .env)'}</strong> | State: Maharashtra (${storeInfo.state_code || '27'})</p>
      </div>
      <div class="badge">
        <h2>TAX INVOICE</h2>
        <p>Original for Recipient</p>
        <p><strong>Invoice No:</strong> ${invoiceNo}</p>
        <p><strong>Date:</strong> ${invoiceDate}</p>
      </div>
    </div>

    <div class="meta">
      <div>
        <p><strong>Billed / Shipped To:</strong></p>
        <p><strong>${order.customer_name}</strong></p>
        <p>Phone: ${order.customer_phone} | Email: ${order.customer_email}</p>
        <p>${
          order.fulfilment_type === 'pickup'
            ? 'Store Pickup — Chetan Stationers Counter, Talegaon Dabhade'
            : `${order.delivery_address || ''}, ${order.city || 'Talegaon Dabhade'}, ${order.state || 'Maharashtra'} - ${order.pin_code || '410506'}`
        }</p>
      </div>
      <div>
        <p><strong>Order & Payment Details:</strong></p>
        <p>Order ID: <strong>${order.id}</strong></p>
        <p>Place of Supply: Maharashtra (${storeInfo.state_code || '27'})</p>
        <p>Payment Method: ${formatPaymentMethod(order.payment_method)}</p>
        <p>Payment Status: <strong style="text-transform:uppercase;">${order.payment_status}</strong>${order.razorpay_payment_id ? ` (${order.razorpay_payment_id})` : ''}</p>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="c" style="width:4%">#</th>
          <th style="width:31%">Item Description</th>
          <th class="c" style="width:8%">HSN</th>
          <th class="c" style="width:6%">Qty</th>
          <th class="r" style="width:10%">Rate</th>
          <th class="r" style="width:11%">Taxable</th>
          <th class="r" style="width:10%">CGST</th>
          <th class="r" style="width:10%">SGST</th>
          <th class="r" style="width:10%">Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="summary">
      <div class="words">
        <p><strong>Amount Chargeable (in words):</strong><br/>${numberToIndianWords(order.total_amount)}</p>
        <p style="margin-top:10px; color:#64748b;">
          * Printed Books (HSN 4901) are 0% GST (Exempt under GST Notification).<br/>
          * Stationery prices are inclusive of applicable CGST &amp; SGST.
        </p>
      </div>
      <div class="totals">
        <table>
          <tr><td>Total Taxable Value</td><td class="r">₹${totalTaxable.toFixed(2)}</td></tr>
          <tr><td>Total CGST</td><td class="r">₹${totalCgst.toFixed(2)}</td></tr>
          <tr><td>Total SGST</td><td class="r">₹${totalSgst.toFixed(2)}</td></tr>
          ${order.discount_amount > 0 ? `<tr><td>Coupon Discount ${order.coupon_code ? `(${order.coupon_code})` : ''}</td><td class="r">- ₹${Number(order.discount_amount).toFixed(2)}</td></tr>` : ''}
          <tr><td>Delivery Charge</td><td class="r">${order.delivery_charge > 0 ? `₹${Number(order.delivery_charge).toFixed(2)}` : 'FREE'}</td></tr>
          <tr class="grand"><td>Grand Total</td><td class="r">₹${Number(order.total_amount).toFixed(2)}</td></tr>
        </table>
      </div>
    </div>

    <div class="footer">
      <div>
        <strong>Declaration:</strong><br/>
        We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.<br/>
        Subject to Pune / Talegaon Jurisdiction. This is a computer-generated invoice.
      </div>
      <div class="sig">
        <div>For <strong>${storeInfo.store_name}</strong></div>
        <div class="sig-line">Authorised Signatory</div>
      </div>
    </div>
  </div>
  <script>window.onload = function() { window.focus(); window.print(); };</script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
        {/* Top Action Bar */}
        <div className="bg-stationer-navy text-white px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-serif font-bold text-base">GST Tax Invoice — {invoiceNo}</h3>
              <p className="text-[11px] text-slate-300">
                Print on A4 printer or choose "Save as PDF" to share via WhatsApp
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 bg-stationer-amber hover:bg-stationer-gold text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition-colors"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Invoice Preview Body */}
        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5 text-xs">
          {!storeInfo.gstin && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs">
              <strong>Note:</strong> Your GSTIN is currently empty. Add{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">STORE_GSTIN="27XXXXXXXXXXXXX"</code> in{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">.env</code> and it will automatically appear on every GST invoice.
            </div>
          )}

          {/* Header Summary */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row justify-between gap-4">
            <div className="space-y-0.5">
              <p className="font-serif font-black text-base text-stationer-navy uppercase">{storeInfo.store_name}</p>
              <p className="text-slate-600">{storeInfo.location}</p>
              <p className="text-slate-600">Ph: {storeInfo.phone} • {storeInfo.email}</p>
              <p className="font-bold text-slate-900 pt-1">
                GSTIN: {storeInfo.gstin || 'Pending Setup'} | State: Maharashtra ({storeInfo.state_code || '27'})
              </p>
            </div>
            <div className="sm:text-right space-y-0.5">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-stationer-navy text-amber-300 font-bold text-[10px] uppercase">
                Tax Invoice
              </span>
              <p className="font-mono font-bold text-slate-900">Invoice: {invoiceNo}</p>
              <p className="text-slate-600">Date: {invoiceDate}</p>
              <p className="text-slate-600">
                Payment: <strong className="uppercase">{order.payment_status}</strong>
              </p>
            </div>
          </div>

          {/* Customer & Order Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border border-slate-200 space-y-1">
              <p className="text-[11px] font-bold uppercase text-slate-400">Billed / Shipped To</p>
              <p className="font-bold text-slate-900">{order.customer_name}</p>
              <p className="text-slate-600">{order.customer_phone} • {order.customer_email}</p>
              <p className="text-slate-600">
                {order.fulfilment_type === 'pickup'
                  ? 'Store Pickup — Chetan Stationers Counter, Talegaon'
                  : `${order.delivery_address || ''}, ${order.city || 'Talegaon Dabhade'} - ${order.pin_code || '410506'}`}
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 space-y-1">
              <p className="text-[11px] font-bold uppercase text-slate-400">Order & Payment Info</p>
              <p className="text-slate-700">Order ID: <strong className="font-mono">{order.id}</strong></p>
              <p className="text-slate-700">Method: <strong>{formatPaymentMethod(order.payment_method)}</strong></p>
              {order.razorpay_payment_id && (
                <p className="text-slate-700">Razorpay Payment ID: <strong className="font-mono">{order.razorpay_payment_id}</strong></p>
              )}
              <p className="text-slate-700">Place of Supply: <strong>Maharashtra ({storeInfo.state_code || '27'})</strong></p>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 text-[11px]">
                  <th className="py-2 px-2.5">#</th>
                  <th className="py-2 px-2.5">Description</th>
                  <th className="py-2 px-2 text-center">HSN</th>
                  <th className="py-2 px-2 text-center">Qty</th>
                  <th className="py-2 px-2 text-right">Rate</th>
                  <th className="py-2 px-2 text-right">Taxable</th>
                  <th className="py-2 px-2 text-right">CGST</th>
                  <th className="py-2 px-2 text-right">SGST</th>
                  <th className="py-2 px-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it) => (
                  <tr key={it.idx}>
                    <td className="py-2 px-2.5 text-slate-500">{it.idx}</td>
                    <td className="py-2 px-2.5 font-semibold text-slate-900">{it.title}</td>
                    <td className="py-2 px-2 text-center font-mono text-slate-600">{it.hsn}</td>
                    <td className="py-2 px-2 text-center">{it.qty}</td>
                    <td className="py-2 px-2 text-right">₹{it.rate.toFixed(2)}</td>
                    <td className="py-2 px-2 text-right">₹{it.taxableValue.toFixed(2)}</td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {it.gstRate ? `${it.gstRate / 2}% (₹${it.cgst.toFixed(2)})` : '0%'}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {it.gstRate ? `${it.gstRate / 2}% (₹${it.sgst.toFixed(2)})` : '0%'}
                    </td>
                    <td className="py-2 px-2.5 text-right font-bold text-slate-900">₹{it.lineTotal.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & Amount in Words */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start pt-1">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <p className="text-[11px] font-bold uppercase text-slate-500">Amount in Words</p>
              <p className="font-semibold text-slate-900">{numberToIndianWords(order.total_amount)}</p>
              <p className="text-[10.5px] text-slate-500 pt-1">
                Printed Books (HSN 4901) are 0% GST Exempt. Stationery items include applicable CGST &amp; SGST.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between text-slate-600">
                <span>Total Taxable Value</span>
                <span>₹{totalTaxable.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>CGST + SGST</span>
                <span>₹{(totalCgst + totalSgst).toFixed(2)}</span>
              </div>
              {order.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount {order.coupon_code ? `(${order.coupon_code})` : ''}</span>
                  <span>- ₹{Number(order.discount_amount).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Charge</span>
                <span>{order.delivery_charge > 0 ? `₹${Number(order.delivery_charge).toFixed(2)}` : 'FREE'}</span>
              </div>
              <div className="flex justify-between font-serif font-black text-base text-stationer-navy border-t border-slate-300 pt-2">
                <span>Grand Total</span>
                <span>₹{Number(order.total_amount).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

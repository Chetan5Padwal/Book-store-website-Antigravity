import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  User, Mail, Phone, MapPin, Plus, Trash2, 
  Package, ShieldCheck, LogOut, CheckCircle2 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authService, orderService } from '../services/api';

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [myOrdersCount, setMyOrdersCount] = useState(0);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newAddr, setNewAddr] = useState({
    recipient_name: user?.full_name || '',
    phone_number: user?.phone_number || '',
    address_line1: '',
    address_line2: '',
    landmark: '',
    city: 'Talegaon Dabhade',
    state: 'Maharashtra',
    pin_code: '410506',
    is_default: false,
  });

  const navigate = useNavigate();

  useEffect(() => {
    const loadData = async () => {
      try {
        const [addrRes, ordRes] = await Promise.all([
          authService.getAddresses(),
          orderService.getMyOrders(),
        ]);
        setAddresses(addrRes.data || []);
        setMyOrdersCount((ordRes.data || []).length);
      } catch (err) {
        console.error('Error loading profile info:', err);
      }
    };
    loadData();
  }, []);

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      const res = await authService.addAddress(newAddr);
      setAddresses([res.data, ...addresses]);
      setShowAddAddress(false);
      setNewAddr({
        recipient_name: user?.full_name || '',
        phone_number: user?.phone_number || '',
        address_line1: '',
        address_line2: '',
        landmark: '',
        city: 'Talegaon Dabhade',
        state: 'Maharashtra',
        pin_code: '410506',
        is_default: false,
      });
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to save address.');
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await authService.deleteAddress(id);
      setAddresses(addresses.filter((a) => a.id !== id));
    } catch (err) {
      alert('Failed to delete address.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header Profile Card */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
        <div className="flex items-center gap-4 text-center sm:text-left">
          <div className="w-16 h-16 rounded-2xl bg-stationer-navy text-amber-400 font-serif font-black text-2xl flex items-center justify-center shadow-md">
            {user?.full_name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-serif font-black text-slate-900">
              {user?.full_name}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">{user?.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 uppercase">
                {user?.role === 'admin' ? 'Store Administrator' : 'Customer Account'}
              </span>
              {user?.phone_number && (
                <span className="text-xs text-slate-600 font-medium">
                  • {user.phone_number}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/orders"
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-semibold text-slate-800 flex items-center gap-1.5 transition-colors"
          >
            <Package className="w-4 h-4 text-amber-600" />
            <span>Orders ({myOrdersCount})</span>
          </Link>

          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="px-4 py-2 border border-slate-200 hover:border-rose-200 hover:bg-rose-50 text-rose-600 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Saved Delivery Addresses Section */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-serif font-bold text-lg text-slate-900">
              Saved Delivery Addresses
            </h2>
            <p className="text-xs text-slate-500">
              For faster checkouts on future book and stationery orders in Talegaon.
            </p>
          </div>
          <button
            onClick={() => setShowAddAddress(!showAddAddress)}
            className="px-4 py-2 bg-stationer-amber hover:bg-stationer-gold text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Address</span>
          </button>
        </div>

        {/* Add Address Form Modal / Accordion */}
        {showAddAddress && (
          <form onSubmit={handleAddAddress} className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
            <h3 className="font-bold text-slate-800 text-sm">New Delivery Address</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Recipient Name *</label>
                <input
                  type="text"
                  required
                  value={newAddr.recipient_name}
                  onChange={(e) => setNewAddr({ ...newAddr, recipient_name: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={newAddr.phone_number}
                  onChange={(e) => setNewAddr({ ...newAddr, phone_number: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Address Line 1 (Flat/House/Street) *</label>
              <input
                type="text"
                required
                value={newAddr.address_line1}
                onChange={(e) => setNewAddr({ ...newAddr, address_line1: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Landmark</label>
                <input
                  type="text"
                  value={newAddr.landmark}
                  onChange={(e) => setNewAddr({ ...newAddr, landmark: e.target.value })}
                  placeholder="Near Railway Station"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">City</label>
                <input
                  type="text"
                  value={newAddr.city}
                  onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">PIN Code *</label>
                <input
                  type="text"
                  required
                  value={newAddr.pin_code}
                  onChange={(e) => setNewAddr({ ...newAddr, pin_code: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="px-4 py-2 bg-stationer-navy text-white rounded-xl font-bold"
              >
                Save Address
              </button>
              <button
                type="button"
                onClick={() => setShowAddAddress(false)}
                className="px-4 py-2 text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Existing Addresses list */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {addresses.length === 0 ? (
            <p className="text-xs text-slate-400 italic">No saved addresses yet.</p>
          ) : (
            addresses.map((addr) => (
              <div key={addr.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 relative space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{addr.recipient_name}</span>
                  <button
                    onClick={() => handleDeleteAddress(addr.id)}
                    className="text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-slate-600">{addr.address_line1}</p>
                {addr.landmark && <p className="text-slate-500">Landmark: {addr.landmark}</p>}
                <p className="text-slate-500">{addr.city}, {addr.state} - {addr.pin_code}</p>
                <p className="text-slate-500 font-mono">Ph: {addr.phone_number}</p>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import {
  QrCode, CheckCircle2, XCircle, Clock, Search, ShieldCheck,
  Phone, ArrowRight, RefreshCw, Copy, Check, Filter, AlertCircle
} from 'lucide-react';
import { adminApi } from '../../lib/api';

interface UpiPaymentItem {
  id: string;
  driverProfileId: string;
  driverName: string;
  driverPhone?: string | null;
  purpose: string;
  amount: number | string;
  utrNumber: string;
  status: 'pending_approval' | 'approved' | 'rejected';
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export default function PaymentApprovalsPage() {
  const [payments, setPayments] = useState<UpiPaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_approval' | 'approved' | 'rejected'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedUtr, setCopiedUtr] = useState<string | null>(null);

  const loadPayments = async () => {
    try {
      setLoading(true);
      const res = await adminApi.getUpiPayments(statusFilter === 'all' ? undefined : statusFilter);
      setPayments(res.items || []);
    } catch (e) {
      console.error('Failed to load UPI payments:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
    const interval = setInterval(loadPayments, 6000);
    return () => clearInterval(interval);
  }, [statusFilter]);

  const handleApprove = async (item: UpiPaymentItem) => {
    if (!confirm(`Approve ₹${item.amount} payment for ${item.driverName || 'Driver'} with UTR ${item.utrNumber}?`)) return;
    try {
      setActionLoading(true);
      await adminApi.approveUpiPayment(item.id);
      await loadPayments();
    } catch (e) {
      alert(`Approval failed: ${e}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (item: UpiPaymentItem) => {
    const reason = prompt(`Enter rejection reason for ${item.driverName || 'Driver'}'s payment:`, 'UTR not matching bank statement');
    if (reason === null) return;
    try {
      setActionLoading(true);
      await adminApi.rejectUpiPayment(item.id, reason);
      await loadPayments();
    } catch (e) {
      alert(`Rejection failed: ${e}`);
    } finally {
      setActionLoading(false);
    }
  };

  const copyToClipboard = (utr: string) => {
    navigator.clipboard.writeText(utr);
    setCopiedUtr(utr);
    setTimeout(() => setCopiedUtr(null), 2000);
  };

  const filtered = payments.filter((p) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      p.utrNumber.toLowerCase().includes(q) ||
      (p.driverName && p.driverName.toLowerCase().includes(q)) ||
      (p.driverPhone && p.driverPhone.toLowerCase().includes(q)) ||
      p.purpose.toLowerCase().includes(q)
    );
  });

  // Calculate summary statistics
  const pendingItems = payments.filter((p) => p.status === 'pending_approval');
  const approvedItems = payments.filter((p) => p.status === 'approved');
  const rejectedItems = payments.filter((p) => p.status === 'rejected');

  const pendingAmount = pendingItems.reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const approvedAmount = approvedItems.reduce((acc, p) => acc + Number(p.amount || 0), 0);

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-purple-100 text-purple-700">
              <QrCode className="w-6 h-6" />
            </span>
            Payment Approvals & Settlements
          </h1>
          <p className="text-slate-500 text-xs md:text-sm mt-1">
            Review 12-digit UPI UTR submissions, approve 10-day commission settlements and daily passes with 1-click.
          </p>
        </div>

        <button
          onClick={loadPayments}
          disabled={loading || actionLoading}
          className="self-start md:self-auto px-4 py-2 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 rounded-xl text-xs font-bold shadow-sm transition flex items-center gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-purple-600' : ''}`} />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-amber-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Pending Approvals</span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{pendingItems.length}</span>
            <span className="text-xs text-amber-600 font-bold">₹{pendingAmount.toFixed(2)}</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Awaiting bank cross-verification</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-emerald-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Approved & Settled</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{approvedItems.length}</span>
            <span className="text-xs text-emerald-600 font-bold">₹{approvedAmount.toFixed(2)}</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Successfully unlocked drivers</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-rose-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-700 uppercase tracking-wider">Rejected</span>
            <div className="w-8 h-8 rounded-lg bg-rose-100 flex items-center justify-center text-rose-600">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{rejectedItems.length}</span>
            <span className="text-xs text-rose-600 font-medium">Declined</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Invalid UTRs or bank mismatches</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Total Submissions</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
              <QrCode className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{payments.length}</span>
            <span className="text-xs text-slate-400">All Time</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Lifetime UPI transactions</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-full sm:w-auto overflow-x-auto">
          {[
            { id: 'all', label: 'All Payments' },
            { id: 'pending_approval', label: `Pending (${pendingItems.length})` },
            { id: 'approved', label: 'Approved' },
            { id: 'rejected', label: 'Rejected' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-purple-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by 12-Digit UTR, Name, Phone..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition"
          />
        </div>
      </div>

      {/* Main List Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading && payments.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-purple-600 mb-2 opacity-80" />
            <p className="text-sm font-semibold text-slate-700">Loading Payment Approvals...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <ShieldCheck className="w-10 h-10 mx-auto text-emerald-500 mb-2 opacity-80" />
            <p className="text-sm font-bold text-slate-700">No Payment Approvals Found</p>
            <p className="text-xs text-slate-400 mt-1">
              {statusFilter === 'pending_approval'
                ? 'All pending UPI submissions have been verified and approved!'
                : 'No transactions match the selected filter or search query.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-5">Driver Details</th>
                  <th className="py-3.5 px-5">Purpose / Plan</th>
                  <th className="py-3.5 px-5">12-Digit Bank UTR</th>
                  <th className="py-3.5 px-5 text-right">Amount</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5">Date & Time</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition">
                    {/* Driver Details */}
                    <td className="py-4 px-5">
                      <div className="font-bold text-slate-900 text-sm">{item.driverName || 'Driver'}</div>
                      <div className="text-slate-500 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{item.driverPhone || 'No phone'}</span>
                      </div>
                    </td>

                    {/* Purpose */}
                    <td className="py-4 px-5">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                          item.purpose === 'commission_settlement'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : item.purpose === 'daily_sub_29'
                            ? 'bg-purple-100 text-purple-800'
                            : item.purpose === 'monthly_699'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {item.purpose === 'commission_settlement'
                          ? '10-Day Commission Settlement'
                          : item.purpose === 'daily_sub_29'
                          ? '₹29 Daily Pass'
                          : item.purpose === 'monthly_699'
                          ? '₹699 Monthly Pass'
                          : 'Wallet Top-Up'}
                      </span>
                    </td>

                    {/* UTR */}
                    <td className="py-4 px-5">
                      <div className="inline-flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                        <span className="font-mono font-extrabold text-slate-900 tracking-wider">
                          {item.utrNumber}
                        </span>
                        <button
                          onClick={() => copyToClipboard(item.utrNumber)}
                          className="text-slate-400 hover:text-purple-600 transition"
                          title="Copy UTR"
                        >
                          {copiedUtr === item.utrNumber ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>

                    {/* Amount */}
                    <td className="py-4 px-5 text-right">
                      <span className="text-sm font-extrabold text-slate-900">
                        ₹ {Number(item.amount).toFixed(2)}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-4 px-5">
                      {item.status === 'pending_approval' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          <Clock className="w-3 h-3 animate-spin" /> Pending Approval
                        </span>
                      ) : item.status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Approved
                        </span>
                      ) : (
                        <div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                            <XCircle className="w-3 h-3" /> Rejected
                          </span>
                          {item.rejectionReason && (
                            <p className="text-[10px] text-rose-500 mt-1 max-w-[140px] truncate" title={item.rejectionReason}>
                              {item.rejectionReason}
                            </p>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Date */}
                    <td className="py-4 px-5 text-slate-500">
                      <div>{new Date(item.createdAt).toLocaleDateString()}</div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>

                    {/* Action */}
                    <td className="py-4 px-5 text-right">
                      {item.status === 'pending_approval' ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(item)}
                            disabled={actionLoading}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm transition flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleReject(item)}
                            disabled={actionLoading}
                            className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-lg text-xs font-bold transition flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">
                          {item.reviewedAt ? `Reviewed ${new Date(item.reviewedAt).toLocaleDateString()}` : 'Completed'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

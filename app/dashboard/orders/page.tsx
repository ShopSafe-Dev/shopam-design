'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useLiveRefresh } from '@/lib/live/useLiveRefresh';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, Loader2 } from 'lucide-react';
import { ordersService } from '@/lib/api/services';
import { transformOrder, type UIOrder, type UIOrderStatus } from './order-transform';
import OrderConversation from './OrderConversation';
import RejectOrderModal from './RejectOrderModal';

export default function OrdersPage() {
  const [activeTab, setActiveTab] = useState<UIOrderStatus>('All');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState<UIOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<UIOrder | null>(null);
  const [convError, setConvError] = useState('');
  const [cancelTarget, setCancelTarget] = useState<UIOrder | null>(null);
  const [notice, setNotice] = useState('');
  const [rejectTarget, setRejectTarget] = useState<UIOrder | null>(null);

  const selectedIdRef = useRef<string | undefined>(undefined);
  selectedIdRef.current = selectedOrder?.id;

  const tabs: UIOrderStatus[] = ['All', 'Pending', 'Confirmed', 'Completed'];

  const refresh = useCallback(async (keepId?: string) => {
    try {
      const data = await ordersService.getVendorOrders();
      const list = data.results.map(transformOrder);
      setOrders(list);
      if (keepId) setSelectedOrder(list.find((o) => o.id === keepId) ?? null);
    } catch {
      /* keep the current list on error */
    }
  }, []);

  useEffect(() => {
    (async () => {
      setIsLoading(true);
      await refresh();
      setIsLoading(false);
    })();
  }, [refresh]);

  // New orders and status changes show up without a reload.
  useLiveRefresh(() => refresh(selectedIdRef.current), { enabled: !isLoading, topics: ['order', 'product'] });

  /** Run an action, then re-read the order so the timeline reflects reality. */
  const run = async (action: () => Promise<unknown>, id: string, errorMessage: string) => {
    setConvError('');
    try {
      await action();
    } catch (e) {
      // 409 = the order is not on that step (the other side acted, or the step was skipped). Show the server's reason.
      const err = e as { response?: { status?: number; data?: { error?: string; detail?: string } } };
      setConvError(err.response?.status === 409 || err.response?.status === 400 ? err.response.data?.error || err.response.data?.detail || errorMessage : errorMessage);
    }
    await refresh(id);
  };

  const handleAccept = (id: string) => run(() => ordersService.acceptOrder(id), id, 'Failed to accept order. Please try again.');
  const handleSetShippingFee = (id: string, fee: number) => run(() => ordersService.setShippingFee(id, fee.toFixed(2)), id, 'Failed to set the delivery fee.');
  const handleConfirmHandover = (id: string, code: string) => run(() => ordersService.confirmHandover(id, { code }), id, 'Wrong code or the order is not ready for handover.');
  const handleStartDelivery = (id: string) => run(() => ordersService.startDelivery(id), id, 'Failed to mark as shipped.');
  const handlePickupDecision = (id: string, action: 'agree' | 'decline', note: string) =>
    run(() => ordersService.pickupDecision(id, action, note), id, 'Could not save your pickup answer.');

  const openCancel = (id: string) => setCancelTarget(orders.find((o) => o.id === id) ?? selectedOrder);
  const openReject = (id: string) => setRejectTarget(orders.find((o) => o.id === id) ?? selectedOrder);

  const handleCancelConfirm = async (reason: string) => {
    if (!cancelTarget) return;
    const id = cancelTarget.id;
    await run(
      async () => setNotice(await ordersService.vendorCancelOrder(id, reason)),
      id,
      'Could not cancel the order. Please try again.'
    );
    setCancelTarget(null);
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!rejectTarget) return;
    await run(
      () => ordersService.rejectOrder(rejectTarget.id, reason),
      rejectTarget.id,
      'Failed to decline the order.'
    );
    setRejectTarget(null);
  };

  const q = query.trim().toLowerCase();
  const filteredOrders = (activeTab === 'All' ? orders : orders.filter((o) => o.status === activeTab)).filter(
    (o) => !q || o.name.toLowerCase().includes(q) || o.item.toLowerCase().includes(q) || o.id.toLowerCase().startsWith(q.replace(/^#/, ''))
  );

  /* ── Conversation view ── */
  if (selectedOrder) {
    return (
      <>
        <OrderConversation
          order={selectedOrder}
          convError={convError}
          onConvErrorChange={setConvError}
          onBack={() => setSelectedOrder(null)}
          onStartDelivery={handleStartDelivery}
          onConfirmHandover={handleConfirmHandover}
          onAccept={handleAccept}
          onCancel={openCancel}
          notice={notice}
          onNoticeChange={setNotice}
          onPickupDecision={handlePickupDecision}
          onReject={openReject}
          onSetShippingFee={handleSetShippingFee}
        />

        <AnimatePresence>
          {cancelTarget && (
            <RejectOrderModal
              title="Cancel order"
              subtitle={
                cancelTarget.apiStatus === 'paid'
                  ? 'The buyer has paid, so they must agree. If they do, they get a full refund. If not, you ship as normal.'
                  : 'The buyer has not paid. The order is cancelled straight away and the buyer is told why.'
              }
              confirmLabel={cancelTarget.apiStatus === 'paid' ? 'Ask buyer to cancel' : 'Cancel order'}
              onClose={() => setCancelTarget(null)}
              onConfirm={handleCancelConfirm}
            />
          )}
          {rejectTarget && (
            <RejectOrderModal
              onClose={() => setRejectTarget(null)}
              onConfirm={handleRejectConfirm}
            />
          )}
        </AnimatePresence>
      </>
    );
  }

  /* ── List view ── */
  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink md:text-3xl">Orders</h1>
          <p className="mt-1 text-sm text-slate-600 md:text-base">
            {isLoading ? 'Loading…' : `${orders.filter((o) => o.status === 'Pending').length} pending`}
          </p>
        </div>
        <button
          onClick={() => { setSearchOpen((v) => !v); if (searchOpen) setQuery(''); }}
          aria-label={searchOpen ? 'Close search' : 'Search orders'}
          aria-expanded={searchOpen}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm"
        >
          <Search size={18} strokeWidth={2.5} />
        </button>
      </motion.div>

      {searchOpen && (
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Customer, item or order number"
          className="w-full rounded-full border border-slate-200 bg-white px-4 py-2.5 text-base outline-none focus:border-ink sm:text-sm"
        />
      )}

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <div className="flex overflow-x-auto rounded-full border border-slate-200 bg-white p-1">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`min-w-[80px] flex-1 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-all md:text-sm ${
                activeTab === tab ? 'bg-ink text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="space-y-3 pb-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={28} className="animate-spin text-[#FA3728]" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white py-10 text-center">
            <p className="font-medium text-slate-600">No orders found.</p>
          </div>
        ) : (
          filteredOrders.map((order) => (
            <button
              key={order.id}
              onClick={() => { setNotice(''); setSelectedOrder(order); }}
              className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-transform active:scale-[0.99] md:p-5"
            >
              <div className="flex gap-4">
                <div className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full ${order.avatarColor} text-lg font-bold text-white`}>
                  {order.avatar}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex items-start justify-between">
                    <h3 className="truncate pr-4 text-sm font-semibold leading-tight text-ink md:text-base">{order.name}</h3>
                    <span className="whitespace-nowrap text-xs font-medium text-slate-500">{order.time}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <div className="flex min-w-0 flex-col">
                      <p className="mb-1 truncate text-xs text-slate-600 md:text-sm">{order.item}</p>
                      <span className="text-sm font-bold text-ink md:text-base">{order.price}</span>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      {order.status === 'Pending' && (
                        <span className="rounded-full bg-[#FA3728]/10 px-2.5 py-1 text-[10px] font-bold text-[#FA3728] md:text-xs">
                          {order.apiStatus === 'pending_customer_approval' ? 'Changes sent' : 'Pending'}
                        </span>
                      )}
                      {order.status === 'Confirmed' && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-600 md:text-xs">
                          {order.apiStatus === 'disputed' ? 'On hold' : order.apiStatus === 'delivered' ? 'Delivered' : 'Confirmed'}
                        </span>
                      )}
                      {order.status === 'Completed' && (
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold md:text-xs ${order.apiStatus === 'cancelled' ? 'bg-slate-100 text-slate-600' : 'bg-blue-50 text-blue-600'}`}>
                          {order.apiStatus === 'cancelled' ? 'Cancelled' : 'Completed'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </button>
          ))
        )}
      </motion.div>
    </div>
  );
}

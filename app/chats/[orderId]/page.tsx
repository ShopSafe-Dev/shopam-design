'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft, Info, Loader2, RefreshCcw } from 'lucide-react';
import { authService, ordersService, reviewsService } from '@/lib/api';
import type { Order } from '@/lib/api';
import { statusLabel } from '@/lib/order-steps';
import OrderProgress from '@/app/components/OrderProgress';
import OrderSteps from '@/app/components/OrderSteps';
import { buildMessagesUI } from './chat-logic';
import MessageBubble from './MessageBubble';
import ReviewModal from './ReviewModal';
import DisputeModal from './DisputeModal';
import { disputesService, type DisputeCategory } from '@/lib/api/disputes';
import { MessageCircle } from 'lucide-react';
import { useUnreadForOrder } from '@/lib/chat/hooks';
import UnreadBadge from '@/app/components/chat/UnreadBadge';

export default function OrderChatPage() {
  const params = useParams();
  const orderId = String(params?.orderId ?? '');
  const router = useRouter();

  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // This page is the ORDER only (status, steps, actions). Talking to the seller is a separate window: /chats/<id>/messages.
  const messages = useMemo(() => (order ? buildMessagesUI(order, [], undefined) : []), [order]);
  const unreadChat = useUnreadForOrder(orderId);

  useEffect(() => {
    if (!orderId) return;
    const user = authService.getCurrentUser();
    if (!user) {
      router.push(`/auth/signin?redirect=${encodeURIComponent(`/chats/${orderId}`)}`);
      return;
    }
    void refreshOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const refreshOrder = async () => {
    try {
      setIsLoading(true);
      setError('');
      setOrder(await ordersService.getOrder(orderId));
    } catch {
      setError('We could not load this order. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // A 409 means the order moved on (or never reached this step): show why and resync instead of a generic error.
  const failWith = async (e: unknown, fallback: string) => {
    const err = e as { response?: { status?: number; data?: { error?: string } } };
    setError(err.response?.status === 409 ? err.response.data?.error || 'This order is not at that step.' : fallback);
    if (err.response?.status === 409) await refreshOrder();
  };

  const handleAcceptChanges = async () => {
    try {
      await ordersService.customerApprove(orderId, { action: 'accept' });
      await refreshOrder();
    } catch (e) {
      await failWith(e, 'Could not accept the changes. Please try again.');
    }
  };

  // Cancel before paying (any step) and turning down the vendor's changes. Two taps, so it is never by accident.
  const [confirming, setConfirming] = useState<'' | 'cancel' | 'reject'>('');
  const [acting, setActing] = useState(false);
  const [cancelNote, setCancelNote] = useState('');
  const actions = order?.workflow?.actions ?? [];
  const handleCancelOrReject = async (kind: 'cancel' | 'reject') => {
    if (confirming !== kind) {
      setConfirming(kind);
      return;
    }
    setActing(true);
    try {
      if (kind === 'reject') await ordersService.customerApprove(orderId, { action: 'reject' });
      else await ordersService.cancelOrder(orderId, cancelNote.trim());
      setConfirming('');
      await refreshOrder();
    } catch (e) {
      await failWith(e, kind === 'reject' ? 'Could not turn down the changes.' : 'Could not cancel the order.');
    } finally {
      setActing(false);
    }
  };

  // The shop asked to cancel this PAID order: agree (order cancelled, full refund) or decline (shop must ship).
  const [answerNotice, setAnswerNotice] = useState('');
  const handleAnswerCancel = async (answer: 'agree' | 'decline') => {
    setActing(true);
    try {
      setAnswerNotice(await ordersService.answerCancel(orderId, answer));
      await refreshOrder();
    } catch (e) {
      await failWith(e, 'Could not send your answer. Please try again.');
    } finally {
      setActing(false);
    }
  };

  const handleRequestChanges = () => {
    router.push(`/chats/${orderId}/messages`);
  };

  // Add delivery details and pay both live on the checkout page, which enforces the same step order.
  const handleReviewAndPay = () => {
    router.push(`/checkout/${orderId}`);
  };

  const handleSubmitReview = async (rating: number, comment: string) => {
    try {
      await reviewsService.createReview({
        order: orderId,
        product: order?.items[0]?.product ?? null,
        rating,
        comment,
      });
    } catch {
      /* review is non-critical */
    } finally {
      setReviewOpen(false);
    }
  };

  /** Raises the dispute and opens it. Throws a readable message for the modal on failure. */
  const handleSubmitDispute = async (category: DisputeCategory, details: string, files: File[]) => {
    try {
      const { dispute_id } = await disputesService.raise(orderId, { category, reason: details, files });
      setDisputeOpen(false);
      router.push(`/disputes/${dispute_id}`);
    } catch (e) {
      const data = (e as { response?: { data?: Record<string, unknown> } }).response?.data;
      const first = data && (typeof data.error === 'string' ? data.error : (Object.values(data).flat()[0] as unknown));
      throw new Error(typeof first === 'string' ? first : 'Could not submit the dispute. Please try again.');
    }
  };

  const vendorName = order?.vendor_name || 'Vendor';
  const showProgress = useMemo(
    () => Boolean(order) && !['pending_vendor_review', 'cancelled'].includes(order!.status),
    [order]
  );

  if (isLoading && !order) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-canvas">
        <Loader2 className="animate-spin text-[#FA3728]" size={32} />
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
        <p className="text-sm text-slate-500">{error}</p>
        <Link href="/chats" className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-white">
          Back to orders
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] flex-col bg-canvas font-sans text-ink antialiased">
      {/* Header */}
      <header className="z-20 flex-shrink-0 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-3 px-4 sm:h-18 sm:px-6">
          <button
            onClick={() => router.push('/chats')}
            aria-label="Back"
            className="flex h-9 w-9 -ml-1 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">
              {vendorName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{vendorName}</p>
              <p className="truncate text-[11px] text-slate-400">
                {order ? statusLabel(order.status) : 'Order'}
              </p>
            </div>
          </div>
          <button
            onClick={() => refreshOrder()}
            aria-label="Refresh"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100"
          >
            <RefreshCcw size={17} className={isLoading ? 'animate-spin text-[#FA3728]' : ''} />
          </button>
        </div>
      </header>

      {/* Tracking */}
      {showProgress && order && (
        <div className="flex-shrink-0 border-b border-slate-200/70 bg-white/70">
          <div className="mx-auto max-w-2xl px-4 py-4 sm:px-6">
            <OrderProgress status={order.status} />
          </div>
        </div>
      )}

      {order?.workflow && (
        <div className="flex-shrink-0 border-b border-slate-200/70 bg-white/70">
          <div className="mx-auto max-w-2xl px-4 py-3 sm:px-6">
            <OrderSteps workflow={order.workflow} />
          </div>
        </div>
      )}

      {error && order && (
        <div className="flex-shrink-0 border-b border-red-100 bg-red-50">
          <div className="mx-auto max-w-2xl px-4 py-2 text-[12px] text-red-600 sm:px-6">{error}</div>
        </div>
      )}

      {/* Messages */}
      <main className="flex-1 overflow-y-auto px-3 py-5 sm:px-4">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          {order?.status === 'pending_vendor_review' && (
            <div className="mx-auto flex max-w-md items-start gap-2 rounded-2xl bg-white px-4 py-3 text-[12px] leading-relaxed text-slate-500 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/70">
              <Info size={15} className="mt-0.5 shrink-0 text-[#FA3728]" />
              The seller will confirm availability and delivery cost before you pay.
            </div>
          )}

          {order?.status === 'disputed' && (
            <Link
              href={`/disputes?order=${orderId}`}
              className="mx-auto flex w-full max-w-md items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-semibold text-amber-900"
            >
              You raised a dispute on this order. Follow it and talk to our team.
              <span className="shrink-0 underline">Open</span>
            </Link>
          )}

          {messages.map((message, i) => (
            <MessageBubble
              key={`${message.id}-${i}`}
              message={message}
              index={i}
              isVendor={false}
              vendorName={vendorName}
              onAcceptChanges={handleAcceptChanges}
              onRequestChanges={handleRequestChanges}
              onReviewAndPay={handleReviewAndPay}
              confirmationCode={order?.confirmation_code}
              onLeaveReview={() => setReviewOpen(true)}
              onRaiseDispute={() => setDisputeOpen(true)}
            />
          ))}
          <div ref={messagesEndRef} />
        </div>
      </main>

      <div className="flex-shrink-0 border-t border-slate-200/70 bg-white pb-[max(env(safe-area-inset-bottom),12px)]">
        <div className="mx-auto max-w-2xl px-4 py-3 sm:px-6">
          {answerNotice && (
            <p className="mb-2 rounded-2xl bg-emerald-50 px-4 py-2.5 text-center text-[13px] font-semibold text-emerald-700">{answerNotice}</p>
          )}
          {actions.includes('answer_cancel') && order?.workflow?.cancel_request && (
            <div className="mb-2 rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-[13px] font-semibold text-amber-900">{vendorName} can&apos;t fulfil this order and asked to cancel it.</p>
              <p className="mt-0.5 text-[12px] text-amber-800">Reason: {order.workflow.cancel_request.reason}</p>
              <p className="mt-1 text-[12px] text-amber-800">
                If you agree, the order is cancelled and you get a full refund to the card or account you paid with.
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => handleAnswerCancel('decline')}
                  className="flex-1 rounded-full border border-slate-300 bg-white py-2.5 text-[13px] font-semibold text-ink disabled:opacity-50"
                >
                  Keep my order
                </button>
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => handleAnswerCancel('agree')}
                  className="flex-1 rounded-full bg-ink py-2.5 text-[13px] font-bold text-white disabled:opacity-50"
                >
                  {acting ? 'Sending…' : 'Cancel and refund me'}
                </button>
              </div>
            </div>
          )}
          {actions.includes('report_not_received') && (
            <button
              type="button"
              onClick={() => setDisputeOpen(true)}
              className="mb-2 w-full rounded-full border border-amber-300 bg-amber-50 py-2.5 text-[13px] font-semibold text-amber-900"
            >
              Haven&apos;t received it? Report it
            </button>
          )}
          {confirming === 'cancel' && (
            <input
              value={cancelNote}
              onChange={(e) => setCancelNote(e.target.value.slice(0, 300))}
              placeholder="Why are you cancelling? (optional)"
              aria-label="Reason for cancelling"
              className="mb-2 w-full rounded-full border border-slate-200 px-4 py-2.5 text-base text-ink outline-none focus:border-ink sm:text-sm"
            />
          )}
          {(actions.includes('reject') || actions.includes('cancel')) && (
            <div className="mb-2 flex gap-2">
              {actions.includes('reject') && (
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => handleCancelOrReject('reject')}
                  className="flex-1 rounded-full border border-slate-200 py-2.5 text-[13px] font-semibold text-ink transition-colors hover:border-ink disabled:opacity-50"
                >
                  {confirming === 'reject' ? 'Tap again: turn down and cancel' : 'Turn down changes'}
                </button>
              )}
              {actions.includes('cancel') && (
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => handleCancelOrReject('cancel')}
                  className="flex-1 rounded-full border border-red-200 py-2.5 text-[13px] font-semibold text-red-600 transition-colors hover:border-red-400 disabled:opacity-50"
                >
                  {confirming === 'cancel' ? 'Tap again to cancel the order' : 'Cancel order'}
                </button>
              )}
            </div>
          )}
          <Link
            href={`/chats/${orderId}/messages`}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white py-3 text-sm font-bold text-ink transition-colors hover:border-ink"
          >
            <MessageCircle size={16} /> Message the seller about this order
            <UnreadBadge count={unreadChat} />
          </Link>
        </div>
      </div>

      <AnimatePresence>
        <ReviewModal
          open={reviewOpen}
          onClose={() => setReviewOpen(false)}
          onSubmit={handleSubmitReview}
        />
        <DisputeModal
          key={order?.status}
          open={disputeOpen}
          onClose={() => setDisputeOpen(false)}
          onSubmit={handleSubmitDispute}
          notReceived={order?.status === 'shipped'}
        />
      </AnimatePresence>
    </div>
  );
}

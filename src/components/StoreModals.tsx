import React, { useEffect, useState } from 'react';
import { Check, Copy, CreditCard, ExternalLink, Landmark } from 'lucide-react';
import { CustomerAccount, ModalType, Order, OrderItem, StoreData } from '../types';
import { FALLBACK_IMG, formatNaira } from '../data/defaultData';
import { generateProductTrackingCode, sanitizeExternalUrl } from '../utils/security';
import { submitRemoteOrder } from '../utils/api';

interface StoreModalsProps {
  modal: ModalType;
  store: StoreData;
  currentUser: CustomerAccount | null;
  supabaseReady?: boolean;
  customerToken?: string | null;
  cartItems: Array<{
    id: string;
    name: string;
    price: number;
    qty: number;
    lineTotal: number;
    image: string;
  }>;
  cartSubtotal: number;
  onClose: () => void;
  onAddToCart: (productId: string, qty?: number) => void;
  onPlaceOrder: (order: Order) => void;
  onNavigateToTrackOrder: (orderId: string) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const StoreModals: React.FC<StoreModalsProps> = ({
  modal,
  store,
  currentUser,
  supabaseReady = false,
  customerToken = null,
  cartItems,
  cartSubtotal,
  onClose,
  onAddToCart,
  onPlaceOrder,
  onNavigateToTrackOrder,
  onShowToast,
}) => {
  const [productQty, setProductQty] = useState(1);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('Lagos');
  const [paymentMode, setPaymentMode] = useState<'bank' | 'gateway'>('bank');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [selectedGatewayId, setSelectedGatewayId] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const activeBanks = (store.siteConfig.bankAccounts || []).filter((b) => b.active);
  const activeGateways = (store.siteConfig.paymentGateways || []).filter((g) => g.active);

  useEffect(() => {
    if (modal.type === 'checkout') {
      setConfirmedOrder(null);
      if (currentUser) {
        setCustomerName((prev) => prev || currentUser.name);
        setCustomerPhone((prev) => prev || currentUser.phone);
        setCustomerEmail((prev) => prev || currentUser.email);
      }
      if (activeBanks.length > 0 && !selectedAccountId) {
        setSelectedAccountId(activeBanks[0].id);
      }
      if (activeGateways.length > 0 && !selectedGatewayId) {
        setSelectedGatewayId(activeGateways[0].id);
      }
      if (activeBanks.length === 0 && activeGateways.length > 0) {
        setPaymentMode('gateway');
      }
    }
  }, [modal.type, currentUser]);

  if (modal.type !== 'product' && modal.type !== 'checkout') return null;

  const waDigits = (store.siteConfig.whatsapp || '2347067194177').replace(/\D/g, '');

  const handleImgFallback = (e: React.SyntheticEvent<HTMLImageElement>) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = FALLBACK_IMG;
  };

  const handleCopy = (val: string, label = 'Copied') => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedValue(val);
    onShowToast(`${label}: ${val}`);
    setTimeout(() => setCopiedValue(null), 1800);
  };

  if (modal.type === 'product') {
    const p = store.products.find((item) => item.id === modal.productId);
    if (!p) return null;
    const cat = store.categories.find((c) => c.id === p.category)?.name || 'Furniture';
    const waMsg = encodeURIComponent(
      `Hello Norvik Furniture & Interiors, I am interested in "${p.name}" priced at ${formatNaira(p.price)}.`
    );

    return (
      <div
        onClick={(e) => e.target === e.currentTarget && onClose()}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2D1C12]/60 backdrop-blur-sm overflow-y-auto"
      >
        <div className="modal-fade relative w-full max-w-2xl bg-[#FFFDF8] rounded-2xl border border-[#E5D9C8] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
          <div className="overflow-y-auto">
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="h-64 md:h-full min-h-[280px] bg-[#FAF5ED]">
                <img
                  src={p.image}
                  alt={p.name}
                  referrerPolicy="no-referrer"
                  onError={handleImgFallback}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-[#7A6555] font-semibold">
                      {cat}
                    </span>
                    <h3 className="text-xl font-bold uppercase tracking-tight text-[#2D1C12] mt-0.5 leading-snug">
                      {p.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close product modal"
                    className="text-2xl text-[#7A6555] hover:text-[#B57C2E] leading-none transition"
                  >
                    &times;
                  </button>
                </div>

                <div className="text-xl font-bold text-[#2D1C12] tabular-nums">{formatNaira(p.price)}</div>
                <p className="text-xs sm:text-sm text-[#6E5849] leading-relaxed">{p.description}</p>

                <div className="space-y-2 bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl p-3.5 text-xs">
                  <div>
                    <span className="font-semibold text-[#2D1C12]">Dimensions: </span>
                    <span className="text-[#6E5849]">{p.dimensions || 'Standard / Customisable'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#2D1C12]">Materials: </span>
                    <span className="text-[#6E5849]">{p.material || 'Seasoned Nigerian Hardwood'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <div className="inline-flex items-center border border-[#E5D9C8] rounded-full bg-[#FAF5ED] overflow-hidden text-[#2D1C12]">
                    <button
                      type="button"
                      onClick={() => setProductQty((q) => Math.max(1, q - 1))}
                      className="px-3.5 py-2 hover:bg-[#B57C2E] hover:text-[#1D1008] font-bold text-sm transition"
                    >
                      -
                    </button>
                    <span className="px-3 text-sm font-semibold tabular-nums">{productQty}</span>
                    <button
                      type="button"
                      onClick={() => setProductQty((q) => q + 1)}
                      className="px-3.5 py-2 hover:bg-[#B57C2E] hover:text-[#1D1008] font-bold text-sm transition"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(p.id, productQty);
                      onClose();
                    }}
                    className="flex-1 bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold py-2.5 px-5 rounded-full transition text-xs uppercase tracking-wider"
                  >
                    Add to Cart
                  </button>
                </div>

                <a
                  href={`https://wa.me/${waDigits}?text=${waMsg}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#FAF5ED] border border-[#E5D9C8] hover:bg-[#B57C2E] hover:text-[#1D1008] hover:border-[#B57C2E] text-[#2D1C12] font-semibold py-2.5 px-4 rounded-full text-xs transition"
                >
                  Ask About Custom Size / Colour
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // CHECKOUT MODAL
  const deliveryFee = deliveryCity === 'Lagos' ? 15000 : deliveryCity === 'Abuja / PH' ? 35000 : 45000;
  const total = cartSubtotal + deliveryFee;

  const selectedBank = activeBanks.find((b) => b.id === selectedAccountId) || activeBanks[0];
  const selectedGateway = activeGateways.find((g) => g.id === selectedGatewayId) || activeGateways[0];

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cartItems.length || submittingOrder) return;

    const chosenMethodLabel =
      paymentMode === 'gateway' && selectedGateway
        ? `Gateway: ${selectedGateway.name}`
        : selectedBank
        ? `Bank Transfer: ${selectedBank.bankName} (${selectedBank.accountNumber})`
        : 'Direct Bank Transfer';

    const paymentAccountUsed =
      paymentMode === 'gateway' && selectedGateway
        ? selectedGateway.name
        : selectedBank
        ? `${selectedBank.bankName} · ${selectedBank.accountNumber}`
        : undefined;

    let finalOrder: Order;
    if (supabaseReady) {
      setSubmittingOrder(true);
      try {
        const res = await submitRemoteOrder(
          {
            customerName: customerName.trim(),
            phone: customerPhone.trim(),
            email: customerEmail.trim(),
            address: deliveryAddress.trim(),
            city: deliveryCity,
            paymentMethod: chosenMethodLabel,
            paymentAccountUsed,
            notes: orderNotes.trim(),
            items: cartItems.map((c) => ({ productId: c.id, qty: c.qty })),
          },
          customerToken
        );
        finalOrder = res.order;
      } catch (err) {
        setSubmittingOrder(false);
        onShowToast(err instanceof Error ? err.message : 'Could not submit order.', 'error');
        return;
      }
      setSubmittingOrder(false);
    } else {
      const orderId = 'NRV-' + Math.floor(100000 + Math.random() * 900000);
      const items: OrderItem[] = cartItems.map((c, idx) => ({
        productId: c.id,
        name: c.name,
        price: c.price,
        qty: c.qty,
        image: c.image,
        trackingCode: generateProductTrackingCode(orderId, idx),
        itemState: 'Payment Submitted',
      }));

      finalOrder = {
        id: orderId,
        createdAt: new Date().toISOString(),
        customerName: customerName.trim(),
        phone: customerPhone.trim(),
        email: customerEmail.trim(),
        address: deliveryAddress.trim(),
        city: deliveryCity,
        paymentMethod: chosenMethodLabel,
        paymentAccountUsed,
        paymentStatus: 'Awaiting Confirmation',
        accountId: currentUser?.id,
        notes: orderNotes.trim(),
        items,
        subtotal: cartSubtotal,
        deliveryFee,
        total,
        status: 'Pending',
      };
    }

    onPlaceOrder(finalOrder);
    setConfirmedOrder(finalOrder);

    // Send confirmation message to the website's WhatsApp account automatically
    const trackingSummary = finalOrder.items
      .map((it) => `${it.name} (${it.trackingCode})`)
      .join(', ');
    const waText = encodeURIComponent(
      `Hello NORVIK, I HAVE MADE PAYMENT of ${formatNaira(finalOrder.total)} via ${chosenMethodLabel}.\nOrder ID: ${finalOrder.id}\nName: ${finalOrder.customerName}\nPhone: ${finalOrder.phone}\nDelivery: ${finalOrder.address}, ${finalOrder.city}\nProduct Tracking Codes: ${trackingSummary}\nPlease confirm payment.`
    );
    const link = document.createElement('a');
    link.href = `https://wa.me/${waDigits}?text=${waText}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2D1C12]/60 backdrop-blur-sm overflow-y-auto"
    >
      <div className="modal-fade relative w-full max-w-2xl bg-[#FFFDF8] rounded-2xl border border-[#E5D9C8] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="bg-[#2D1C12] text-[#FFFDF8] px-6 py-4 flex items-center justify-between border-b border-[#E5D9C8]">
          <h3 className="text-base font-bold uppercase tracking-wider">
            {confirmedOrder ? 'Payment Submitted & Tracking Codes Ready' : 'Secure Checkout & Payment'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="text-2xl text-[#E5D9C8] hover:text-[#D19A4A] leading-none transition"
          >
            &times;
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 bg-[#FAF5ED]">
          {confirmedOrder ? (
            <div className="space-y-4 py-2">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#D19A4A] text-[#23140B] flex items-center justify-center text-xl font-bold">
                  ✓
                </div>
                <h4 className="text-xl sm:text-2xl font-bold text-[#2D1C12]">
                  Payment Logged, {confirmedOrder.customerName}!
                </h4>
                <p className="text-xs text-[#6E5849] max-w-md mx-auto">
                  Copy your generated product tracking codes below. Once confirmed by our team, each product&apos;s production and delivery state updates live.
                </p>
              </div>

              <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#7A6555]">Main Order ID</div>
                  <div className="text-xl font-bold text-[#2D1C12] font-mono">{confirmedOrder.id}</div>
                  <div className="text-xs font-semibold text-[#6E5849] tabular-nums">
                    Total: {formatNaira(confirmedOrder.total)} &middot; {confirmedOrder.paymentStatus}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(confirmedOrder.id, 'Order ID Copied')}
                  className="inline-flex items-center gap-1.5 bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] px-3.5 py-2 rounded-full text-xs font-semibold transition"
                >
                  {copiedValue === confirmedOrder.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy Order ID</span>
                </button>
              </div>

              {/* Per-Product Generated Tracking Codes with Copy */}
              <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#2D1C12]">
                  Generated Tracking Code Per Product ({confirmedOrder.items.length})
                </div>
                {confirmedOrder.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#2D1C12] truncate">
                        {item.name} &times; {item.qty}
                      </div>
                      <div className="text-[11px] text-[#6E5849] mt-0.5">
                        Status: <span className="font-semibold text-[#2D1C12]">{item.itemState || 'Payment Submitted'}</span>
                      </div>
                    </div>
                    {item.trackingCode && (
                      <button
                        type="button"
                        onClick={() => handleCopy(item.trackingCode!, 'Tracking Code Copied')}
                        className="inline-flex items-center gap-1.5 bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-mono text-xs font-semibold px-3.5 py-2 rounded-full transition shrink-0"
                      >
                        <span>{item.trackingCode}</span>
                        {copiedValue === item.trackingCode ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-1">
                <a
                  href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                    `Hello Norvik, I HAVE MADE PAYMENT for Order ${confirmedOrder.id} (${formatNaira(confirmedOrder.total)}).\nTracking Codes: ${confirmedOrder.items.map((i) => `${i.name}: ${i.trackingCode}`).join(', ')}\nPlease confirm payment.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#FFFDF8] border border-[#E5D9C8] hover:bg-[#B57C2E] hover:text-[#1D1008] hover:border-[#B57C2E] text-[#2D1C12] font-semibold px-5 py-2.5 rounded-full text-xs transition"
                >
                  Send Payment Proof via WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateToTrackOrder(confirmedOrder.id);
                  }}
                  className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold px-5 py-2.5 rounded-full text-xs transition"
                >
                  Track Products Live
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCheckoutSubmit} className="space-y-4">
              <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#7A6555]">Order Summary</div>
                {cartItems.map((item) => (
                  <div key={item.id} className="flex justify-between text-xs sm:text-sm">
                    <span className="text-[#2D1C12]">
                      {item.name} &times; {item.qty}
                    </span>
                    <span className="font-semibold text-[#2D1C12] tabular-nums">{formatNaira(item.lineTotal)}</span>
                  </div>
                ))}
                <div className="border-t border-[#E5D9C8] pt-2 flex justify-between text-xs text-[#6E5849] tabular-nums">
                  <span>Delivery ({deliveryCity})</span>
                  <span>{formatNaira(deliveryFee)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#2D1C12] pt-1 tabular-nums">
                  <span>Total Payable</span>
                  <span>{formatNaira(total)}</span>
                </div>
              </div>

              {/* Payment Account / Gateway Selector */}
              <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="font-bold uppercase tracking-wider text-[#2D1C12]">
                    1. Select &amp; Complete Payment
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMode('bank')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-semibold border transition ${
                        paymentMode === 'bank'
                          ? 'bg-[#D19A4A] text-[#23140B] border-[#D19A4A] hover:bg-[#B57C2E] hover:border-[#B57C2E]'
                          : 'bg-[#FAF5ED] text-[#6E5849] border-[#E5D9C8] hover:bg-[#D19A4A] hover:text-[#23140B]'
                      }`}
                    >
                      <Landmark className="w-3.5 h-3.5" />
                      <span>Bank Account</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMode('gateway')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-semibold border transition ${
                        paymentMode === 'gateway'
                          ? 'bg-[#D19A4A] text-[#23140B] border-[#D19A4A] hover:bg-[#B57C2E] hover:border-[#B57C2E]'
                          : 'bg-[#FAF5ED] text-[#6E5849] border-[#E5D9C8] hover:bg-[#D19A4A] hover:text-[#23140B]'
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Payment Gateway</span>
                    </button>
                  </div>
                </div>

                {paymentMode === 'bank' && (
                  <div className="space-y-2">
                    {activeBanks.length === 0 ? (
                      <div className="p-3 bg-[#FAF5ED] border border-[#E5D9C8] rounded-lg text-[#6E5849]">
                        No bank account configured yet. You may switch to Payment Gateway or continue to notify us via WhatsApp.
                      </div>
                    ) : (
                      activeBanks.map((bank) => (
                        <div
                          key={bank.id}
                          onClick={() => setSelectedAccountId(bank.id)}
                          className={`cursor-pointer p-3 rounded-xl border transition flex flex-wrap items-center justify-between gap-2 ${
                            selectedBank?.id === bank.id
                              ? 'border-[#D19A4A] bg-[#FAF5ED]'
                              : 'border-[#E5D9C8] bg-[#FFFDF8] hover:border-[#D19A4A]'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <div className="font-bold text-[#2D1C12]">{bank.bankName}</div>
                            <div className="text-[#6E5849]">{bank.accountName}</div>
                            <div className="font-mono font-bold text-sm text-[#2D1C12]">{bank.accountNumber}</div>
                            {bank.instructions && (
                              <div className="text-[11px] text-[#7A6555]">{bank.instructions}</div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              handleCopy(bank.accountNumber, 'Account Number Copied');
                            }}
                            className="inline-flex items-center gap-1.5 bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] px-3 py-1.5 rounded-full font-semibold transition"
                          >
                            {copiedValue === bank.accountNumber ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Copy Number</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {paymentMode === 'gateway' && (
                  <div className="space-y-2">
                    {activeGateways.length === 0 ? (
                      <div className="p-3 bg-[#FAF5ED] border border-[#E5D9C8] rounded-lg text-[#6E5849]">
                        No active payment gateway configured yet.
                      </div>
                    ) : (
                      activeGateways.map((gw) => {
                        const safeHref = sanitizeExternalUrl(gw.paymentLink);
                        return (
                          <div
                            key={gw.id}
                            onClick={() => setSelectedGatewayId(gw.id)}
                            className={`cursor-pointer p-3 rounded-xl border transition flex flex-wrap items-center justify-between gap-2 ${
                              selectedGateway?.id === gw.id
                                ? 'border-[#D19A4A] bg-[#FAF5ED]'
                                : 'border-[#E5D9C8] bg-[#FFFDF8] hover:border-[#D19A4A]'
                            }`}
                          >
                            <div className="space-y-0.5">
                              <div className="font-bold text-[#2D1C12]">{gw.name}</div>
                              {gw.instructions && (
                                <div className="text-[11px] text-[#6E5849]">{gw.instructions}</div>
                              )}
                            </div>
                            {safeHref && (
                              <a
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(ev) => ev.stopPropagation()}
                                className="inline-flex items-center gap-1.5 bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] px-3.5 py-1.5 rounded-full font-semibold transition"
                              >
                                <span>Pay via Gateway</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 space-y-3.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#2D1C12]">
                  2. Customer &amp; Delivery Details
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Chinedu Okafor"
                      className="w-full px-3 py-2 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Phone / WhatsApp *</label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+234 800 000 0000"
                      className="w-full px-3 py-2 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Email Address</label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3 py-2 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Delivery Region *</label>
                    <select
                      value={deliveryCity}
                      onChange={(e) => setDeliveryCity(e.target.value)}
                      className="w-full px-3 py-2 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    >
                      <option value="Lagos">Lagos Metro (₦15,000)</option>
                      <option value="Abuja / PH">Abuja / Port Harcourt (₦35,000)</option>
                      <option value="Other States">Other Nigerian States (₦45,000)</option>
                    </select>
                  </div>
                </div>

                <div className="text-sm">
                  <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Delivery Address *</label>
                  <input
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House number, street, estate, and landmark"
                    className="w-full px-3 py-2 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                  />
                </div>

                <div className="text-sm">
                  <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Colour / Fabric / Transfer Note</label>
                  <input
                    type="text"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Optional preferred fabric shade or transfer sender name..."
                    className="w-full px-3 py-2 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingOrder}
                className="w-full bg-[#D19A4A] hover:bg-[#B57C2E] disabled:opacity-60 text-[#23140B] font-semibold py-3.5 rounded-full text-xs uppercase tracking-wider transition shadow-md"
              >
                {submittingOrder
                  ? 'Saving Order & Generating Codes...'
                  : `I Have Made Payment (${formatNaira(total)}) → Send WhatsApp & Generate Codes`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

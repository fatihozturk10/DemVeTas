import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Coins, Crown, Eye, RefreshCw, Shirt, Sparkles, Tag, X } from 'lucide-react';
import {
  DEFAULT_COSMETICS,
  SHOP_CATEGORY_LABELS,
  SHOP_ITEMS,
  getShopItem,
  type CafePlayer,
  type PlayerCosmetics,
  type ShopCategory,
  type ShopItemDef,
} from '../shared/types';
import { drawAvatarPreview } from '../game/cafeRenderer';

interface ShopModalProps {
  open: boolean;
  player: CafePlayer | null;
  onClose: () => void;
  onBuyItem: (itemId: string) => void;
  onEquipItem: (category: ShopCategory, itemId: string) => void;
  onRefillChips: () => void;
}

const CATEGORIES: ShopCategory[] = ['hat', 'eyewear', 'outfit', 'aura', 'title'];

const CATEGORY_ICONS: Record<ShopCategory, React.ReactNode> = {
  hat: <Crown className="h-4 w-4" />,
  eyewear: <Eye className="h-4 w-4" />,
  outfit: <Shirt className="h-4 w-4" />,
  aura: <Sparkles className="h-4 w-4" />,
  title: <Tag className="h-4 w-4" />,
};

const RARITY_STYLES: Record<ShopItemDef['rarity'], { label: string; className: string }> = {
  klasik: {
    label: 'Klasik',
    className: 'bg-stone-800/90 text-stone-300 border-stone-600/50',
  },
  ozel: {
    label: 'Özel',
    className: 'bg-amber-950/90 text-amber-300 border-amber-500/40',
  },
  vip: {
    label: 'VIP',
    className: 'bg-rose-950/90 text-amber-200 border-amber-400/60',
  },
};

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  player,
  onClose,
  onBuyItem,
  onEquipItem,
  onRefillChips,
}) => {
  const [activeCategory, setActiveCategory] = useState<ShopCategory>('hat');
  const [previewItem, setPreviewItem] = useState<ShopItemDef | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const chips = player?.chips ?? 0;
  const ownedSet = useMemo(() => new Set(player?.ownedItems ?? []), [player?.ownedItems]);
  const equipped: PlayerCosmetics = useMemo(
    () => ({
      ...DEFAULT_COSMETICS,
      ...(player?.cosmetics ?? {}),
    }),
    [player?.cosmetics]
  );

  const previewCosmetics: PlayerCosmetics = useMemo(() => {
    if (!previewItem) return equipped;
    return {
      ...equipped,
      [previewItem.category]: previewItem.id,
    };
  }, [equipped, previewItem]);

  const itemsInCategory = useMemo(
    () => SHOP_ITEMS.filter((item) => item.category === activeCategory),
    [activeCategory]
  );

  // Live animated avatar preview canvas
  useEffect(() => {
    if (!open || !player) return;
    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = 240;
        const cssH = 220;
        if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
          canvas.width = Math.round(cssW * dpr);
          canvas.height = Math.round(cssH * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          drawAvatarPreview(
            ctx,
            cssW,
            cssH,
            player.avatar,
            previewCosmetics,
            player.name,
            (now - start) / 1000
          );
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [open, player, previewCosmetics]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !player) return null;

  const defaultSlotValue = activeCategory === 'outfit' ? 'default' : 'none';
  const currentEquippedInCategory = equipped[activeCategory];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-[#1c120c] text-[#f6ead8] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 bg-gradient-to-r from-[#2c1a10] via-[#24150d] to-[#2c1a10] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight text-amber-100 sm:text-xl">
                Kafe Butiği & Gardırop
              </h2>
              <p className="text-xs text-amber-200/70">
                Masalarda kazandığın jetonlarla tarzını oluştur — tüm kafede anında görünür.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-[#140d09] px-3.5 py-2">
              <Coins className="h-4 w-4 text-amber-400" />
              <span className="font-mono text-base font-bold text-amber-300">
                {chips.toLocaleString('tr-TR')}
              </span>
              <span className="text-xs font-medium text-amber-200/70">Jeton</span>
            </div>

            {chips < 250 && (
              <button
                type="button"
                onClick={onRefillChips}
                className="flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-600/25 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-600/40"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                +500 Destek
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/25 bg-[#2a1a11] text-amber-200/80 transition hover:border-amber-400/50 hover:text-amber-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[270px_1fr]">
          {/* Left: Live Preview Pedestal & Earning Guide */}
          <div className="flex flex-col gap-3 border-b border-amber-500/15 bg-[#160e0a] p-4 md:border-b-0 md:border-r">
            <div className="relative overflow-hidden rounded-xl border border-amber-500/25 bg-[#140c08]">
              <canvas
                ref={canvasRef}
                className="mx-auto block h-[210px] w-[240px]"
              />
              {previewItem && (
                <div className="absolute inset-x-2 bottom-2 flex items-center justify-between rounded-lg border border-amber-400/35 bg-[#1a100a]/90 px-2.5 py-1 text-[11px] text-amber-200 backdrop-blur-sm">
                  <span className="truncate font-semibold">Önizleme: {previewItem.name}</span>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="ml-2 text-amber-300/80 hover:text-amber-100"
                  >
                    Sıfırla
                  </button>
                </div>
              )}
            </div>

            {/* Active Cosmetics Summary */}
            <div className="rounded-xl border border-amber-500/15 bg-[#21140d]/80 p-3">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
                Üzerindeki Eşyalar
              </div>
              <div className="space-y-1.5 text-xs">
                {CATEGORIES.map((cat) => {
                  const id = equipped[cat];
                  const item = id !== 'none' && id !== 'default' ? getShopItem(id) : null;
                  return (
                    <div key={cat} className="flex items-center justify-between gap-2">
                      <span className="text-amber-200/60">{SHOP_CATEGORY_LABELS[cat]}</span>
                      <span className="truncate font-semibold text-amber-100">
                        {item ? item.name : 'Standart'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* How to Earn Coins */}
            <div className="mt-auto rounded-xl border border-emerald-500/20 bg-emerald-950/25 p-3 text-[11px] leading-relaxed text-emerald-100/85">
              <div className="mb-1 flex items-center gap-1.5 font-bold text-emerald-300">
                <Coins className="h-3.5 w-3.5" />
                Nasıl Jeton Kazanılır?
              </div>
              <ul className="space-y-0.5 text-emerald-100/75">
                <li>• Masa oyunu galibiyeti: <strong className="text-amber-300">+180 Jeton</strong></li>
                <li>• Tamamlanan maç katılımı: <strong className="text-amber-300">+45 Jeton</strong></li>
                <li>• Pratik modda zafer: <strong className="text-amber-300">+30 Jeton</strong></li>
                <li>• VIP Salonda Slot, Rulet & Blackjack!</li>
              </ul>
            </div>
          </div>

          {/* Right: Category Tabs + Item Grid */}
          <div className="flex min-h-0 flex-col bg-[#1d130d]">
            {/* Category Navigation */}
            <div className="flex flex-wrap gap-1.5 border-b border-amber-500/15 bg-[#22150e] px-4 py-3">
              {CATEGORIES.map((cat) => {
                const active = activeCategory === cat;
                const ownedInCat = SHOP_ITEMS.filter(
                  (i) => i.category === cat && ownedSet.has(i.id)
                ).length;
                const totalInCat = SHOP_ITEMS.filter((i) => i.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat);
                      setPreviewItem(null);
                    }}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-100 shadow-sm'
                        : 'border-amber-500/15 bg-[#180f0a] text-amber-200/70 hover:border-amber-500/35 hover:text-amber-100'
                    }`}
                  >
                    {CATEGORY_ICONS[cat]}
                    <span>{SHOP_CATEGORY_LABELS[cat]}</span>
                    <span className="ml-0.5 text-[10px] opacity-70">
                      {ownedInCat}/{totalInCat}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Catalog Grid */}
            <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2">
              {/* Unequip / Standard Option */}
              <div
                onMouseEnter={() => setPreviewItem(null)}
                className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                  currentEquippedInCategory === defaultSlotValue
                    ? 'border-emerald-400/55 bg-emerald-950/25'
                    : 'border-amber-500/15 bg-[#261810]/80 hover:border-amber-400/35'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-amber-100">
                      {activeCategory === 'outfit' ? 'Varsayılan Ceket' : 'Çıkar / Kullanma'}
                    </span>
                    <span className="rounded border border-stone-600/50 bg-stone-800/80 px-1.5 py-0.5 text-[10px] font-semibold text-stone-300">
                      Ücretsiz
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-amber-200/65">
                    {activeCategory === 'outfit'
                      ? 'Girişte seçtiğin klasik ceket rengine dön.'
                      : 'Bu kategorideki eşyayı karakterinden çıkar.'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={currentEquippedInCategory === defaultSlotValue}
                  onClick={() => onEquipItem(activeCategory, defaultSlotValue)}
                  className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                    currentEquippedInCategory === defaultSlotValue
                      ? 'cursor-default border border-emerald-400/40 bg-emerald-600/20 text-emerald-300'
                      : 'border border-amber-500/30 bg-[#322015] text-amber-100 hover:bg-[#3e281a]'
                  }`}
                >
                  {currentEquippedInCategory === defaultSlotValue ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Aktif
                    </>
                  ) : (
                    'Seç'
                  )}
                </button>
              </div>

              {/* Shop Catalog Items */}
              {itemsInCategory.map((item) => {
                const owned = ownedSet.has(item.id);
                const isEquipped = currentEquippedInCategory === item.id;
                const canAfford = chips >= item.price;
                const rarity = RARITY_STYLES[item.rarity];

                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => setPreviewItem(item)}
                    onMouseLeave={() => setPreviewItem(null)}
                    onClick={() => setPreviewItem(item)}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                      isEquipped
                        ? 'border-emerald-400/60 bg-emerald-950/25 shadow-md'
                        : previewItem?.id === item.id
                        ? 'border-amber-400/55 bg-[#311e13]'
                        : 'border-amber-500/15 bg-[#261810]/85 hover:border-amber-400/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-3 w-3 shrink-0 rounded-full border border-white/40 shadow-sm"
                            style={{ backgroundColor: item.accent }}
                          />
                          <h3 className="text-sm font-bold text-amber-50">{item.name}</h3>
                        </div>
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${rarity.className}`}
                        >
                          {rarity.label}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-amber-200/70">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2">
                      {owned ? (
                        <button
                          type="button"
                          disabled={isEquipped}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEquipItem(item.category, item.id);
                          }}
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                            isEquipped
                              ? 'cursor-default border border-emerald-400/45 bg-emerald-600/25 text-emerald-300'
                              : 'bg-amber-500 text-[#1b1008] hover:bg-amber-400'
                          }`}
                        >
                          {isEquipped ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Kuşanıldı
                            </>
                          ) : (
                            'Kuşan'
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            onBuyItem(item.id);
                          }}
                          className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                            canAfford
                              ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-[#1c1108] shadow hover:from-amber-400 hover:to-amber-300'
                              : 'cursor-not-allowed border border-amber-500/15 bg-[#19100b] text-amber-200/40'
                          }`}
                        >
                          <Coins className="h-3.5 w-3.5" />
                          <span>
                            {canAfford
                              ? `Satın Al · ${item.price} Jeton`
                              : `Yetersiz (${item.price} Jeton)`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

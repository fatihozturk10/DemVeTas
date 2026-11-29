export type ShopCategory = 'hat' | 'eyewear' | 'outfit' | 'aura' | 'title';

export interface PlayerCosmetics {
  hat: string;
  eyewear: string;
  outfit: string;
  aura: string;
  title: string;
}

export const DEFAULT_COSMETICS: PlayerCosmetics = {
  hat: 'none',
  eyewear: 'none',
  outfit: 'default',
  aura: 'none',
  title: 'none',
};

export interface ShopItemDef {
  id: string;
  category: ShopCategory;
  name: string;
  description: string;
  price: number;
  accent: string;
  rarity: 'klasik' | 'ozel' | 'vip';
  titleText?: string;
}

export const SHOP_CATEGORY_LABELS: Record<ShopCategory, string> = {
  hat: 'Şapka & Başlık',
  eyewear: 'Gözlük',
  outfit: 'Kıyafet',
  aura: 'Aura & Efekt',
  title: 'Unvan',
};

export const SHOP_ITEMS: ShopItemDef[] = [
  // Şapka & Başlık
  {
    id: 'hat_fez',
    category: 'hat',
    name: 'Osmanlı Fesi',
    description: 'Altın püsküllü klasik kıraathane fesi.',
    price: 250,
    accent: '#dc2626',
    rarity: 'klasik',
  },
  {
    id: 'hat_beret',
    category: 'hat',
    name: 'Sanatçı Beresi',
    description: 'Bordo yün bere — çizim masalarının favorisi.',
    price: 350,
    accent: '#9f1239',
    rarity: 'klasik',
  },
  {
    id: 'hat_fedora',
    category: 'hat',
    name: 'Kıraathane Fötrü',
    description: 'Kehribar şeritli şık espresso fötr şapka.',
    price: 450,
    accent: '#b45309',
    rarity: 'ozel',
  },
  {
    id: 'hat_cowboy',
    category: 'hat',
    name: 'Anadolu Şapkası',
    description: 'Geniş siperli süet macera şapkası.',
    price: 550,
    accent: '#92400e',
    rarity: 'ozel',
  },
  {
    id: 'hat_tophat',
    category: 'hat',
    name: 'VIP Silindir Şapka',
    description: 'Kırmızı ipek kuşaklı parlak siyah silindir.',
    price: 900,
    accent: '#18181b',
    rarity: 'vip',
  },
  {
    id: 'hat_crown',
    category: 'hat',
    name: 'Kafe Kralı Tacı',
    description: 'Yakut taşlı som altın şampiyon tacı.',
    price: 1200,
    accent: '#f59e0b',
    rarity: 'vip',
  },

  // Gözlük
  {
    id: 'eye_aviator',
    category: 'eyewear',
    name: 'Pilot Gözlüğü',
    description: 'Altın çerçeveli klasik füme cam gözlük.',
    price: 300,
    accent: '#d97706',
    rarity: 'klasik',
  },
  {
    id: 'eye_monocle',
    category: 'eyewear',
    name: 'Altın Monokl',
    description: 'İnce zincirli aristokrat gözlüğü.',
    price: 450,
    accent: '#eab308',
    rarity: 'ozel',
  },
  {
    id: 'eye_star',
    category: 'eyewear',
    name: 'Yıldız Gözlük',
    description: 'Parti masalarında parlayan yıldız çerçeve.',
    price: 600,
    accent: '#f59e0b',
    rarity: 'ozel',
  },
  {
    id: 'eye_visor',
    category: 'eyewear',
    name: 'VIP Altın Vizör',
    description: 'Gece salonu için parlak kehribar vizör.',
    price: 800,
    accent: '#fbbf24',
    rarity: 'vip',
  },

  // Kıyafet / Ceket
  {
    id: 'outfit_gs',
    category: 'outfit',
    name: 'GS Parçalı Forma',
    description: 'Klasik sarı-kırmızı parçalı taraftar forması.',
    price: 400,
    accent: '#dc2626',
    rarity: 'ozel',
  },
  {
    id: 'outfit_fb',
    category: 'outfit',
    name: 'FB Çubuklu Forma',
    description: 'Efsane sarı-lacivert çubuklu taraftar forması.',
    price: 400,
    accent: '#1e3a8a',
    rarity: 'ozel',
  },
  {
    id: 'outfit_bjk',
    category: 'outfit',
    name: 'BJK Çubuklu Forma',
    description: 'Klasik siyah-beyaz çubuklu taraftar forması.',
    price: 400,
    accent: '#18181b',
    rarity: 'ozel',
  },
  {
    id: 'outfit_ts',
    category: 'outfit',
    name: 'TS Bordo-Mavi Forma',
    description: 'Klasik bordo-mavi çubuklu Karadeniz forması.',
    price: 400,
    accent: '#7f1d1d',
    rarity: 'ozel',
  },
  {
    id: 'outfit_jersey_red',
    category: 'outfit',
    name: 'Langırt Kırmızı Forma',
    description: 'Çubuklu kırmızı-beyaz nostaljik takım forması.',
    price: 350,
    accent: '#dc2626',
    rarity: 'klasik',
  },
  {
    id: 'outfit_jersey_blue',
    category: 'outfit',
    name: 'Langırt Mavi Forma',
    description: 'Çubuklu lacivert-altın klasik takım forması.',
    price: 350,
    accent: '#2563eb',
    rarity: 'klasik',
  },
  {
    id: 'outfit_emerald',
    category: 'outfit',
    name: 'Zümrüt Kruvaze',
    description: 'Pirinç düğmeli zümrüt yeşili ceket.',
    price: 650,
    accent: '#059669',
    rarity: 'ozel',
  },
  {
    id: 'outfit_tuxedo',
    category: 'outfit',
    name: 'VIP Smokin',
    description: 'Kırmızı papyonlu gece siyahı smokin.',
    price: 850,
    accent: '#18181b',
    rarity: 'vip',
  },
  {
    id: 'outfit_velvet',
    category: 'outfit',
    name: 'Altın İşlemeli Kadife',
    description: 'Yakası altın sırmalı bordo kadife ceket.',
    price: 1100,
    accent: '#881337',
    rarity: 'vip',
  },

  // Aura & Efekt
  {
    id: 'aura_emerald',
    category: 'aura',
    name: 'Zümrüt Hale',
    description: 'Adımlarının altında yumuşak zümrüt parıltısı.',
    price: 500,
    accent: '#10b981',
    rarity: 'klasik',
  },
  {
    id: 'aura_gold',
    category: 'aura',
    name: 'Altın Parıltı',
    description: 'Etrafında dönen sıcak altın yıldız kıvılcımları.',
    price: 700,
    accent: '#f59e0b',
    rarity: 'ozel',
  },
  {
    id: 'aura_ember',
    category: 'aura',
    name: 'Kızıl Kıvılcım',
    description: 'Yürürken sıcak köz kıvılcımları saçar.',
    price: 950,
    accent: '#ef4444',
    rarity: 'vip',
  },
  {
    id: 'aura_royal',
    category: 'aura',
    name: 'Şampiyon Halesi',
    description: 'Çift katmanlı dönen altın şampiyonluk çemberi.',
    price: 1500,
    accent: '#fbbf24',
    rarity: 'vip',
  },

  // Unvan
  {
    id: 'title_tea',
    category: 'title',
    name: 'Çay Tiryakisi',
    description: 'İsminin altında "Çay Tiryakisi" unvanı görünür.',
    price: 200,
    accent: '#d97706',
    rarity: 'klasik',
    titleText: 'Çay Tiryakisi',
  },
  {
    id: 'title_dice',
    category: 'title',
    name: 'Zar Ustası',
    description: 'İsminin altında "Zar Ustası" unvanı görünür.',
    price: 350,
    accent: '#dc2626',
    rarity: 'klasik',
    titleText: 'Zar Ustası',
  },
  {
    id: 'title_foosball',
    category: 'title',
    name: 'Langırt Kralı',
    description: 'İsminin altında "Langırt Kralı" unvanı görünür.',
    price: 500,
    accent: '#16a34a',
    rarity: 'ozel',
    titleText: 'Langırt Kralı',
  },
  {
    id: 'title_emlak',
    category: 'title',
    name: 'Emlak Baronu',
    description: 'İsminin altında "Emlak Baronu" unvanı görünür.',
    price: 750,
    accent: '#0284c7',
    rarity: 'ozel',
    titleText: 'Emlak Baronu',
  },
  {
    id: 'title_legend',
    category: 'title',
    name: 'VIP Efsane',
    description: 'İsminin altında parlak "VIP Efsane" unvanı görünür.',
    price: 1400,
    accent: '#f59e0b',
    rarity: 'vip',
    titleText: 'VIP Efsane',
  },
];

const SHOP_ITEM_MAP = new Map<string, ShopItemDef>(SHOP_ITEMS.map((item) => [item.id, item]));

export function getShopItem(id: string): ShopItemDef | undefined {
  return SHOP_ITEM_MAP.get(id);
}

export function getTitleLabel(titleId: string | undefined): string | null {
  if (!titleId || titleId === 'none') return null;
  const item = SHOP_ITEM_MAP.get(titleId);
  return item?.titleText ?? null;
}

export function sanitizeOwnedItems(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<string>();
  for (const entry of raw) {
    if (typeof entry === 'string' && SHOP_ITEM_MAP.has(entry)) {
      valid.add(entry);
    }
  }
  return Array.from(valid);
}

export function sanitizeCosmetics(raw: unknown, ownedItems: string[]): PlayerCosmetics {
  const owned = new Set(ownedItems);
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<PlayerCosmetics>;
  const pick = (category: ShopCategory, val: unknown, fallback: string): string => {
    if (typeof val !== 'string' || val === fallback) return fallback;
    const item = SHOP_ITEM_MAP.get(val);
    if (item && item.category === category && owned.has(val)) {
      return val;
    }
    return fallback;
  };
  return {
    hat: pick('hat', src.hat, 'none'),
    eyewear: pick('eyewear', src.eyewear, 'none'),
    outfit: pick('outfit', src.outfit, 'default'),
    aura: pick('aura', src.aura, 'none'),
    title: pick('title', src.title, 'none'),
  };
}

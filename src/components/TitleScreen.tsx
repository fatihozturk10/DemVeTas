import { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, PlusCircle, Shuffle } from 'lucide-react';
import {
  HAIR_COLORS,
  JACKET_COLORS,
  SKIN_TONES,
  type AvatarConfig,
} from '../shared/types';
import { sound } from '../game/sound';

interface TitleScreenProps {
  connected: boolean;
  error: string | null;
  onCreateRoom: (name: string, avatar: AvatarConfig) => void;
  onJoinRoom: (roomCode: string, name: string, avatar: AvatarConfig) => void;
}

const HAIR_STYLE_LABELS = ['Kısa', 'Dalgalı', 'Topuz', 'Kıvırcık', 'Uzun', 'Yok'] as const;

const FACIAL_HAIR_LABELS: { id: AvatarConfig['facialHair']; label: string }[] = [
  { id: 'none', label: 'Yok' },
  { id: 'mustache', label: 'Bıyık' },
  { id: 'beard', label: 'Sakal' },
];

const ACCESSORY_LABELS: { id: AvatarConfig['accessory']; label: string }[] = [
  { id: 'none', label: 'Yok' },
  { id: 'glasses', label: 'Gözlük' },
  { id: 'sunglasses', label: 'Güneş' },
  { id: 'beanie', label: 'Bere' },
  { id: 'cap', label: 'Şapka' },
  { id: 'scarf', label: 'Atkı' },
];

const DEFAULT_AVATAR: AvatarConfig = {
  jacketColor: JACKET_COLORS[0],
  skinTone: SKIN_TONES[1],
  hairColor: HAIR_COLORS[0],
  hairStyle: 0,
  facialHair: 'none',
  accessory: 'none',
};

function loadSavedAvatar(): AvatarConfig {
  try {
    const raw = localStorage.getItem('demtas_avatar');
    if (!raw) return DEFAULT_AVATAR;
    const parsed = JSON.parse(raw) as Partial<AvatarConfig>;
    return {
      jacketColor:
        typeof parsed.jacketColor === 'string' && JACKET_COLORS.includes(parsed.jacketColor)
          ? parsed.jacketColor
          : DEFAULT_AVATAR.jacketColor,
      skinTone:
        typeof parsed.skinTone === 'string' && SKIN_TONES.includes(parsed.skinTone)
          ? parsed.skinTone
          : DEFAULT_AVATAR.skinTone,
      hairColor:
        typeof parsed.hairColor === 'string' && HAIR_COLORS.includes(parsed.hairColor)
          ? parsed.hairColor
          : DEFAULT_AVATAR.hairColor,
      hairStyle:
        typeof parsed.hairStyle === 'number' && parsed.hairStyle >= 0 && parsed.hairStyle <= 5
          ? parsed.hairStyle
          : 0,
      facialHair:
        parsed.facialHair === 'mustache' || parsed.facialHair === 'beard'
          ? parsed.facialHair
          : 'none',
      accessory: ACCESSORY_LABELS.some((x) => x.id === parsed.accessory)
        ? (parsed.accessory as AvatarConfig['accessory'])
        : 'none',
    };
  } catch {
    return DEFAULT_AVATAR;
  }
}

function AvatarPreview({ avatar }: { avatar: AvatarConfig }) {
  return (
    <svg viewBox="0 0 96 96" className="w-20 h-20 sm:w-[88px] sm:h-[88px] mland:w-16 mland:h-16 shrink-0">
      <defs>
        <radialGradient id="avatarWarmBg" cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#3c2516" />
          <stop offset="100%" stopColor="#160e09" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="92" height="92" rx="16" fill="url(#avatarWarmBg)" />
      {/* Soft ground shadow */}
      <ellipse cx="48" cy="79" rx="25" ry="9" fill="rgba(8,5,3,0.5)" />

      {/* Back layer for long flowing hair */}
      {avatar.hairStyle === 4 && (
        <ellipse cx="48" cy="52" rx="22" ry="20" fill={avatar.hairColor} />
      )}

      {/* Shoulders & Jacket */}
      <ellipse
        cx="48"
        cy="69"
        rx="25"
        ry="16"
        fill={avatar.jacketColor}
        stroke="#1a110b"
        strokeWidth="2.4"
      />
      {/* Shirt collar & V-neck lapels */}
      <path d="M40 57 L48 69 L56 57 Z" fill="#f7efe3" />
      <path
        d="M39 57 L45 68 M57 57 L51 68"
        stroke="rgba(26,17,11,0.45)"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Cozy Café Scarf */}
      {avatar.accessory === 'scarf' && (
        <g>
          <ellipse
            cx="48"
            cy="58"
            rx="16"
            ry="6.5"
            fill="#9f1d22"
            stroke="#f5d48f"
            strokeWidth="1.4"
          />
          <rect x="52" y="59" width="7.5" height="17" rx="3" fill="#85161b" stroke="#f5d48f" strokeWidth="1" />
          <line x1="53.5" y1="73" x2="58" y2="73" stroke="#f5d48f" strokeWidth="1.2" />
        </g>
      )}

      {/* Ears */}
      <circle cx="30" cy="41" r="4" fill={avatar.skinTone} stroke="#1a110b" strokeWidth="1.6" />
      <circle cx="66" cy="41" r="4" fill={avatar.skinTone} stroke="#1a110b" strokeWidth="1.6" />

      {/* Head */}
      <circle cx="48" cy="40" r="18.5" fill={avatar.skinTone} stroke="#1a110b" strokeWidth="2.2" />

      {/* Subtle warm cheeks */}
      <ellipse cx="37" cy="45" rx="3.2" ry="1.8" fill="rgba(210,95,75,0.22)" />
      <ellipse cx="59" cy="45" rx="3.2" ry="1.8" fill="rgba(210,95,75,0.22)" />

      {/* Hair Styles */}
      {avatar.hairStyle === 0 && (
        <path d="M29.5 36 A18.5 18.5 0 0 1 66.5 36 Q48 27.5 29.5 36 Z" fill={avatar.hairColor} />
      )}
      {avatar.hairStyle === 1 && (
        <>
          <path d="M28.5 39 A19.5 19.5 0 0 1 67.5 39 Q48 26.5 28.5 39 Z" fill={avatar.hairColor} />
          <circle cx="32.5" cy="43" r="6.5" fill={avatar.hairColor} />
          <circle cx="63.5" cy="43" r="6.5" fill={avatar.hairColor} />
        </>
      )}
      {avatar.hairStyle === 2 && (
        <>
          <path d="M29.5 37 A18.5 18.5 0 0 1 66.5 37 Q48 27 29.5 37 Z" fill={avatar.hairColor} />
          <circle cx="48" cy="17.5" r="8.5" fill={avatar.hairColor} stroke="#1a110b" strokeWidth="1.6" />
        </>
      )}
      {avatar.hairStyle === 3 && (
        <g fill={avatar.hairColor}>
          <circle cx="34" cy="28" r="7.5" />
          <circle cx="42" cy="23.5" r="8" />
          <circle cx="54" cy="23.5" r="8" />
          <circle cx="62" cy="28" r="7.5" />
        </g>
      )}
      {avatar.hairStyle === 4 && (
        <>
          <path d="M28.5 37 A19.5 19.5 0 0 1 67.5 37 Q48 27 28.5 37 Z" fill={avatar.hairColor} />
          <ellipse cx="31.5" cy="49" rx="5" ry="12" fill={avatar.hairColor} />
          <ellipse cx="64.5" cy="49" rx="5" ry="12" fill={avatar.hairColor} />
        </>
      )}

      {/* Eyebrows */}
      <path
        d="M38.5 36.5 Q41.5 34.8 44.5 36.2 M51.5 36.2 Q54.5 34.8 57.5 36.5"
        stroke={avatar.hairStyle === 5 ? '#4a3528' : avatar.hairColor}
        strokeWidth="1.7"
        fill="none"
        strokeLinecap="round"
      />

      {/* Eyes with bright catchlight */}
      <circle cx="41.5" cy="41.5" r="2.3" fill="#1b1411" />
      <circle cx="54.5" cy="41.5" r="2.3" fill="#1b1411" />
      <circle cx="40.8" cy="40.7" r="0.8" fill="#ffffff" />
      <circle cx="53.8" cy="40.7" r="0.8" fill="#ffffff" />

      {/* Facial Hair */}
      {avatar.facialHair === 'beard' && (
        <path
          d="M32 45 C33 56.5 41 60.5 48 60.5 C55 60.5 63 56.5 64 45 C60 48.5 55 48.5 48 48.5 C41 48.5 36 48.5 32 45 Z"
          fill={avatar.hairColor}
        />
      )}
      {avatar.facialHair === 'mustache' && (
        <path
          d="M41.5 48.5 Q45 45.8 48 47.6 Q51 45.8 54.5 48.5"
          stroke={avatar.hairColor}
          strokeWidth="2.8"
          fill="none"
          strokeLinecap="round"
        />
      )}

      {/* Warm smile */}
      <path
        d="M43.5 50.5 Q48 53.6 52.5 50.5"
        stroke={avatar.facialHair === 'beard' ? '#f3dfd0' : '#5c3622'}
        strokeWidth="1.7"
        fill="none"
        strokeLinecap="round"
      />

      {/* Glasses / Sunglasses / Headwear */}
      {avatar.accessory === 'glasses' && (
        <g stroke="#292524" strokeWidth="1.9" fill="rgba(255,255,255,0.14)">
          <circle cx="41.5" cy="41.5" r="5.3" />
          <circle cx="54.5" cy="41.5" r="5.3" />
          <line x1="46.8" y1="41.5" x2="49.2" y2="41.5" />
        </g>
      )}
      {avatar.accessory === 'sunglasses' && (
        <g>
          <rect x="34.5" y="37.5" width="12" height="7.6" rx="2.5" fill="#151210" stroke="#d49c54" strokeWidth="1.4" />
          <rect x="49.5" y="37.5" width="12" height="7.6" rx="2.5" fill="#151210" stroke="#d49c54" strokeWidth="1.4" />
          <line x1="46.5" y1="40.5" x2="49.5" y2="40.5" stroke="#d49c54" strokeWidth="1.5" />
          <line x1="37" y1="39.5" x2="40" y2="39.5" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="52" y1="39.5" x2="55" y2="39.5" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      )}
      {avatar.accessory === 'beanie' && (
        <g>
          <path d="M29.5 33.5 A18.5 18.5 0 0 1 66.5 33.5 Z" fill="#991b1b" stroke="#1a110b" strokeWidth="1.6" />
          <rect x="29" y="30" width="38" height="5.8" rx="2.5" fill="#f5ece1" stroke="#1a110b" strokeWidth="1.2" />
          <circle cx="48" cy="14" r="3.6" fill="#f5ece1" stroke="#1a110b" strokeWidth="1.2" />
        </g>
      )}
      {avatar.accessory === 'cap' && (
        <g>
          <path d="M29.5 33.5 A18.5 18.5 0 0 1 66.5 33.5 Z" fill="#1e3a5f" stroke="#1a110b" strokeWidth="1.6" />
          <rect x="30" y="30.5" width="42" height="5.8" rx="2.8" fill="#162d4b" stroke="#1a110b" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
}

export function TitleScreen({
  connected,
  error,
  onCreateRoom,
  onJoinRoom,
}: TitleScreenProps) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [avatarTab, setAvatarTab] = useState<'face' | 'style' | 'accessory'>('face');
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('demtas_name') || '';
    } catch {
      return '';
    }
  });
  const [roomCode, setRoomCode] = useState('');
  const [avatar, setAvatar] = useState<AvatarConfig>(loadSavedAvatar);

  // Persist avatar look locally
  useEffect(() => {
    try {
      localStorage.setItem('demtas_avatar', JSON.stringify(avatar));
    } catch {
      // ignore storage errors
    }
  }, [avatar]);

  // Read ?oda=CODE from URL if shared by a friend
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('oda');
    if (codeParam) {
      setRoomCode(codeParam.toUpperCase().slice(0, 6));
      setMode('join');
    }
  }, []);

  const randomizeAvatar = () => {
    sound.playWoodTap(440, 0.08);
    setAvatar({
      jacketColor: JACKET_COLORS[Math.floor(Math.random() * JACKET_COLORS.length)],
      skinTone: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
      hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
      hairStyle: Math.floor(Math.random() * HAIR_STYLE_LABELS.length),
      facialHair: FACIAL_HAIR_LABELS[Math.floor(Math.random() * FACIAL_HAIR_LABELS.length)].id,
      accessory: ACCESSORY_LABELS[Math.floor(Math.random() * ACCESSORY_LABELS.length)].id,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim() || 'Misafir';
    try {
      localStorage.setItem('demtas_name', trimmedName);
    } catch {
      // ignore storage errors
    }
    sound.playWoodTap(340, 0.14);
    if (mode === 'create') {
      onCreateRoom(trimmedName, avatar);
    } else {
      onJoinRoom(roomCode, trimmedName, avatar);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#16100c] flex flex-col justify-between">
      {/* Full-viewport atmospheric key-art backdrop */}
      <img
        src="/src/assets/images/cafe_title_backdrop_1795690136781.jpg"
        alt="Dem & Taş Masa Oyunları Kafesi"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />
      {/* Measured contrast scrim over left negative space */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#140d09]/95 via-[#18100b]/82 to-[#140d09]/35 sm:via-[#18100b]/70 sm:to-transparent" />

      {/* Main Content Container nestled in the left negative space */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center mland:items-center px-5 sm:px-10 lg:px-16 mland:pl-[max(1rem,env(safe-area-inset-left))] mland:pr-[max(1rem,env(safe-area-inset-right))] py-6 mland:py-2 overflow-y-auto cafe-scroll">
        <div className="w-full max-w-[430px] mland:max-w-[780px] mland:mx-auto flex flex-col mland:flex-row mland:items-center gap-5 mland:gap-5">
          {/* Bespoke inline SVG Title Lockup */}
          <div className="space-y-2 mland:w-[250px] mland:shrink-0">
            <div className="flex items-center gap-3.5 mland:gap-2.5">
              <svg
                viewBox="0 0 64 64"
                className="w-12 h-12 mland:w-10 mland:h-10 shrink-0 drop-shadow-md"
                aria-hidden="true"
              >
                <rect
                  x="4"
                  y="4"
                  width="56"
                  height="56"
                  rx="14"
                  fill="#29180e"
                  stroke="#d49c54"
                  strokeWidth="2.5"
                />
                {/* Stylized Turkish Tulip Tea Glass */}
                <path
                  d="M22 18 H42 C41 25 37 29 37 34 C37 40 42 44 41 50 H23 C22 44 27 40 27 34 C27 29 23 25 22 18 Z"
                  fill="#9f2414"
                  stroke="#f5d9a8"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M25 23 H39"
                  stroke="#f5b95c"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {/* Subtle steam curl */}
                <path
                  d="M32 10 Q35 12.5 32 15"
                  stroke="#f5d9a8"
                  strokeWidth="1.8"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
              <div>
                <h1 className="font-display text-4xl sm:text-5xl mland:text-3xl font-bold tracking-tight text-[#fbf2e4] leading-none">
                  Dem &amp; Taş
                </h1>
                <p className="text-xs sm:text-sm mland:text-[11px] text-amber-200/75 mt-1">
                  Satranç · Tavla · Okey 101 · Mangala · Reversi · Pişti · Dost Kazığı · Çiz &amp; Bil · Sahte Ressam · Kulaktan Kulağa · Karakter Tamamla · Farkle
                </p>
              </div>
            </div>
            <p className="text-sm mland:text-xs text-[#e3d2bc]/85 leading-relaxed max-w-md">
              Arkadaşlarınla özel oda koduyla buluş, kafede karakterinle dolaş, çayını kap ve masalara oturup gerçek zamanlı oyna.
            </p>
          </div>

          {/* Room & Character Setup Form */}
          <form
            onSubmit={handleSubmit}
            className="mland:flex-1 mland:min-w-0 bg-[#1c120c]/92 border border-amber-200/15 rounded-2xl p-4 sm:p-5 mland:p-3 shadow-2xl space-y-4 mland:space-y-2.5"
          >
            {/* Segmented Room Mode Tabs */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#120b07] border border-amber-200/10">
              <button
                type="button"
                onClick={() => {
                  sound.playWoodTap(400, 0.06);
                  setMode('create');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 mland:py-1.5 px-3 rounded-lg text-xs sm:text-sm mland:text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'create'
                    ? 'bg-amber-600 text-[#180f0a]'
                    : 'text-amber-100/70 hover:text-amber-100'
                }`}
              >
                <PlusCircle className="w-4 h-4 shrink-0" />
                Kafe Odası Kur
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playWoodTap(400, 0.06);
                  setMode('join');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 mland:py-1.5 px-3 rounded-lg text-xs sm:text-sm mland:text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'join'
                    ? 'bg-amber-600 text-[#180f0a]'
                    : 'text-amber-100/70 hover:text-amber-100'
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                Kodla Katıl
              </button>
            </div>

            {/* Player Nickname & Room Code */}
            <div className={mode === 'join' ? 'space-y-3 mland:space-y-0 mland:grid mland:grid-cols-2 mland:gap-2' : 'space-y-3 mland:space-y-2'}>
              <div>
                <label className="block text-xs mland:text-[11px] font-medium text-amber-200/75 mb-1 mland:mb-0.5">
                  Oyuncu Adı
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Örn. Kerem, Zeynep..."
                  className="w-full px-3.5 py-2.5 mland:py-1.5 mland:px-3 rounded-xl bg-[#120b07] border border-amber-200/15 focus:border-amber-400 focus:outline-none text-sm mland:text-xs text-[#fbf2e4] placeholder:text-amber-200/30"
                />
              </div>

              {mode === 'join' && (
                <div>
                  <label className="block text-xs mland:text-[11px] font-medium text-amber-200/75 mb-1 mland:mb-0.5">
                    Arkadaşının Oda Kodu
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={roomCode}
                    onChange={(e) =>
                      setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                    placeholder="Örn. DEM492"
                    className="w-full px-3.5 py-2.5 mland:py-1.5 mland:px-3 rounded-xl bg-[#120b07] border border-amber-200/15 focus:border-amber-400 focus:outline-none text-base mland:text-sm font-mono-num tracking-[0.22em] text-amber-200 placeholder:tracking-normal placeholder:text-amber-200/30 uppercase"
                  />
                </div>
              )}
            </div>

            {/* Enhanced Character Appearance Picker */}
            <div className="pt-2.5 mland:pt-2 border-t border-amber-200/10 space-y-2.5 mland:space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-amber-200/80">
                  Karakter Görünümü
                </span>
                <button
                  type="button"
                  onClick={randomizeAvatar}
                  className="flex items-center gap-1 text-xs font-medium text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Rastgele
                </button>
              </div>

              <div className="flex items-start gap-3">
                {/* Live Character Portrait */}
                <div className="shrink-0 rounded-2xl border border-amber-300/20 overflow-hidden shadow-inner">
                  <AvatarPreview avatar={avatar} />
                </div>

                {/* Compact Category Tabs & Controls */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#120b07] border border-amber-200/10">
                    {(
                      [
                        { id: 'face', label: 'Yüz & Saç' },
                        { id: 'style', label: 'Kıyafet' },
                        { id: 'accessory', label: 'Aksesuar' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          sound.playWoodTap(430, 0.05);
                          setAvatarTab(tab.id);
                        }}
                        className={`py-1 px-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                          avatarTab === tab.id
                            ? 'bg-[#362114] text-amber-200'
                            : 'text-amber-100/55 hover:text-amber-100'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="h-[124px] flex flex-col justify-start">
                    {avatarTab === 'face' && (
                      <div className="space-y-2">
                        {/* Skin Tone + Hair Color Swatches */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-amber-200/60 shrink-0">Ten</span>
                          <div className="flex items-center gap-1.5">
                            {SKIN_TONES.map((tone) => (
                              <button
                                key={tone}
                                type="button"
                                onClick={() => setAvatar((a) => ({ ...a, skinTone: tone }))}
                                aria-label="Ten rengi"
                                style={{ backgroundColor: tone }}
                                className={`w-5 h-5 rounded-full transition-transform ${
                                  avatar.skinTone === tone
                                    ? 'ring-2 ring-amber-300 scale-110'
                                    : 'opacity-80 hover:opacity-100'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-amber-200/60 shrink-0">Saç</span>
                          <div className="flex items-center gap-1.5">
                            {HAIR_COLORS.map((col) => (
                              <button
                                key={col}
                                type="button"
                                onClick={() => setAvatar((a) => ({ ...a, hairColor: col }))}
                                aria-label="Saç rengi"
                                style={{ backgroundColor: col }}
                                className={`w-5 h-5 rounded-full border border-white/15 transition-transform ${
                                  avatar.hairColor === col
                                    ? 'ring-2 ring-amber-300 scale-110'
                                    : 'opacity-80 hover:opacity-100'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        {/* Hair Styles */}
                        <div className="grid grid-cols-3 gap-1">
                          {HAIR_STYLE_LABELS.map((label, idx) => (
                            <button
                              key={label}
                              type="button"
                              onClick={() => {
                                sound.playWoodTap(410, 0.05);
                                setAvatar((a) => ({ ...a, hairStyle: idx }));
                              }}
                              className={`py-1 px-1.5 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                                avatar.hairStyle === idx
                                  ? 'bg-amber-600/25 border-amber-400/60 text-amber-200'
                                  : 'bg-[#23150d] border-amber-200/10 text-amber-100/70 hover:text-amber-100'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {avatarTab === 'style' && (
                      <div className="space-y-2.5">
                        {/* Jacket colors */}
                        <div className="space-y-1">
                          <span className="block text-[11px] text-amber-200/60">Kıyafet Rengi</span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {JACKET_COLORS.map((col) => (
                              <button
                                key={col}
                                type="button"
                                onClick={() => setAvatar((a) => ({ ...a, jacketColor: col }))}
                                aria-label="Kıyafet rengi"
                                style={{ backgroundColor: col }}
                                className={`w-5 h-5 rounded-full border border-white/15 transition-transform ${
                                  avatar.jacketColor === col
                                    ? 'ring-2 ring-amber-300 scale-110'
                                    : 'opacity-80 hover:opacity-100'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        {/* Facial hair */}
                        <div className="space-y-1">
                          <span className="block text-[11px] text-amber-200/60">Sakal &amp; Bıyık</span>
                          <div className="grid grid-cols-3 gap-1">
                            {FACIAL_HAIR_LABELS.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  sound.playWoodTap(410, 0.05);
                                  setAvatar((a) => ({ ...a, facialHair: item.id }));
                                }}
                                className={`py-1 px-2 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                                  avatar.facialHair === item.id
                                    ? 'bg-amber-600/25 border-amber-400/60 text-amber-200'
                                    : 'bg-[#23150d] border-amber-200/10 text-amber-100/70 hover:text-amber-100'
                                }`}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {avatarTab === 'accessory' && (
                      <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                        {ACCESSORY_LABELS.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              sound.playWoodTap(410, 0.05);
                              setAvatar((a) => ({ ...a, accessory: item.id }));
                            }}
                            className={`py-1.5 px-2 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                              avatar.accessory === item.id
                                ? 'bg-amber-600/25 border-amber-400/60 text-amber-200'
                                : 'bg-[#23150d] border-amber-200/10 text-amber-100/70 hover:text-amber-100'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <div className="px-3 py-2 rounded-lg bg-red-950/75 border border-red-500/35 text-xs text-red-200">
                {error}
              </div>
            )}

            {/* Primary CTA */}
            <button
              type="submit"
              disabled={!connected}
              className="w-full flex items-center justify-center gap-2 py-3 mland:py-2 px-5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-[#180f0a] font-bold text-sm mland:text-xs transition-colors shadow-lg whitespace-nowrap"
            >
              {!connected
                ? 'Sunucuya Bağlanılıyor...'
                : mode === 'create'
                ? 'Özel Kafe Odası Aç'
                : 'Odaya Giriş Yap'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Single flat control-hint line at bottom */}
      <div className="relative z-10 px-6 py-3 mland:hidden text-xs text-amber-200/60 flex flex-wrap items-center justify-between gap-2">
        <span>Dokun / WASD Yürü · Masaya Tıkla Otur · E Etkileşim · Özel Oda Kodu</span>
        <span>Sadece kod ile arkadaşlarınla</span>
      </div>
    </div>
  );
}

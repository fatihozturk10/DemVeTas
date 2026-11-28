import {
  Circle,
  Eraser,
  PaintBucket,
  Paintbrush,
  Palette,
  Slash,
  Spline,
  Square,
  Trash2,
  Triangle,
  Undo2,
} from 'lucide-react';
import {
  supportsFillToggle,
  type DrawToolKind,
} from '../../shared/drawingTools';
import { DRAW_BRUSH_SIZES, DRAW_PALETTE } from '../../game/drawingRender';
import { sound } from '../../game/sound';

interface DrawingToolbarProps {
  tool: DrawToolKind;
  color: string;
  brushSize: number;
  shapeFilled: boolean;
  canUndo: boolean;
  canClear: boolean;
  onSelectTool: (tool: DrawToolKind) => void;
  onSelectColor: (color: string) => void;
  onSelectBrushSize: (size: number) => void;
  onToggleShapeFilled: () => void;
  onUndo: () => void;
  onClear: () => void;
  /** Optional extra content rendered on the right (e.g. Submit button in Telephone/Corpse) */
  rightExtra?: React.ReactNode;
}

const TOOL_BUTTONS: {
  id: DrawToolKind;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'freehand', label: 'Kalem', Icon: Paintbrush },
  { id: 'line', label: 'Düz Çizgi', Icon: Slash },
  { id: 'curve', label: 'Falsolu Çizgi', Icon: Spline },
  { id: 'rect', label: 'Kare / Dikdörtgen', Icon: Square },
  { id: 'circle', label: 'Yuvarlak / Daire', Icon: Circle },
  { id: 'triangle', label: 'Üçgen', Icon: Triangle },
  { id: 'fill', label: 'Dolduran Boya', Icon: PaintBucket },
  { id: 'eraser', label: 'Silgi', Icon: Eraser },
];

export function DrawingToolbar({
  tool,
  color,
  brushSize,
  shapeFilled,
  canUndo,
  canClear,
  onSelectTool,
  onSelectColor,
  onSelectBrushSize,
  onToggleShapeFilled,
  onUndo,
  onClear,
  rightExtra,
}: DrawingToolbarProps) {
  const showFillToggle = supportsFillToggle(tool);
  const isCustomColor = !DRAW_PALETTE.some(
    (p) => p.color.toLowerCase() === color.toLowerCase()
  );

  return (
    <div className="bg-[#1e130c] border border-amber-200/15 rounded-2xl mland:rounded-xl px-2.5 py-2 mland:px-2 mland:py-1 space-y-2 mland:space-y-1 shrink-0">
      {/* Row 1: Drawing Tools, Shape Fill Toggle, Brush Sizes, Undo & Clear */}
      <div className="flex flex-wrap mland:flex-nowrap mland:overflow-x-auto cafe-scroll items-center justify-between gap-1.5">
        {/* Tool Selector Strip */}
        <div className="flex items-center gap-1 p-1 mland:p-0.5 rounded-xl bg-[#130c08] border border-amber-200/10 shrink-0">
          {TOOL_BUTTONS.map(({ id, label, Icon }) => {
            const active = tool === id;
            return (
              <button
                key={id}
                type="button"
                title={label}
                aria-label={label}
                onClick={() => {
                  sound.playWoodTap(420, 0.04);
                  onSelectTool(id);
                }}
                className={`h-7 sm:h-8 mland:h-6 px-2 mland:px-1.5 rounded-lg flex items-center justify-center gap-1 text-[11px] font-semibold transition-colors shrink-0 ${
                  active
                    ? 'bg-amber-500 text-[#180f0a] shadow-sm'
                    : 'text-amber-100/75 hover:bg-[#2a1a10] hover:text-amber-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 mland:w-3.5 mland:h-3.5 shrink-0" />
              </button>
            );
          })}

          {showFillToggle && (
            <button
              type="button"
              onClick={() => {
                sound.playWoodTap(450, 0.04);
                onToggleShapeFilled();
              }}
              title={shapeFilled ? 'İçi Dolu Şekil' : 'Sadece Çerçeve'}
              className={`ml-0.5 h-7 sm:h-8 mland:h-6 px-2 rounded-lg border text-[10px] sm:text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                shapeFilled
                  ? 'bg-amber-600/35 border-amber-400/60 text-amber-200'
                  : 'bg-[#25170e] border-amber-200/15 text-amber-200/75 hover:text-amber-100'
              }`}
            >
              {shapeFilled ? 'İçi Dolu' : 'Çerçeve'}
            </button>
          )}
        </div>

        {/* Brush Sizes + Undo/Clear + Optional Right Extra */}
        <div className="flex items-center gap-1.5 mland:gap-1 shrink-0">
          <div
            className={`flex items-center gap-0.5 p-1 mland:p-0.5 rounded-xl bg-[#130c08] border border-amber-200/10 transition-opacity ${
              tool === 'fill' ? 'opacity-40 pointer-events-none' : ''
            }`}
          >
            {DRAW_BRUSH_SIZES.map((b) => (
              <button
                key={b.size}
                type="button"
                title={b.label}
                aria-label={`Kalınlık: ${b.label}`}
                onClick={() => onSelectBrushSize(b.size)}
                className={`w-7 h-7 mland:w-6 mland:h-6 rounded-lg flex items-center justify-center transition-colors ${
                  brushSize === b.size
                    ? 'bg-amber-600 text-[#180f0a]'
                    : 'text-amber-100/75 hover:bg-[#2a1a10]'
                }`}
              >
                <span
                  className={`${b.dotClass} rounded-full ${
                    brushSize === b.size ? 'bg-[#180f0a]' : 'bg-amber-100'
                  }`}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!canUndo}
            onClick={() => {
              sound.playWoodTap(320, 0.05);
              onUndo();
            }}
            title="Geri Al"
            aria-label="Geri Al"
            className="flex items-center gap-1 px-2.5 py-1.5 mland:px-2 mland:py-1 rounded-xl mland:rounded-lg bg-[#2a1a10] hover:bg-[#3a2417] disabled:opacity-40 border border-amber-200/15 text-xs mland:text-[11px] font-semibold text-amber-100 transition-colors whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline mland:hidden">Geri Al</span>
          </button>

          <button
            type="button"
            disabled={!canClear}
            onClick={() => {
              sound.playWoodTap(260, 0.06);
              onClear();
            }}
            title="Temizle"
            aria-label="Temizle"
            className="flex items-center gap-1 px-2.5 py-1.5 mland:px-2 mland:py-1 rounded-xl mland:rounded-lg bg-[#341914] hover:bg-red-900/60 disabled:opacity-40 border border-red-400/20 text-xs mland:text-[11px] font-semibold text-red-100 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline mland:hidden">Temizle</span>
          </button>

          {rightExtra}
        </div>
      </div>

      {/* Row 2: Expanded 17-Color Swatch Bar + Full Custom Color Picker */}
      <div className="flex flex-wrap mland:flex-nowrap mland:overflow-x-auto cafe-scroll items-center gap-1.5 mland:gap-1 pt-0.5">
        {DRAW_PALETTE.map((item) => {
          const selected =
            tool !== 'eraser' && color.toLowerCase() === item.color.toLowerCase();
          return (
            <button
              key={item.color}
              type="button"
              title={item.label}
              aria-label={item.label}
              onClick={() => {
                if (tool === 'eraser') onSelectTool('freehand');
                onSelectColor(item.color);
              }}
              className={`w-6 h-6 sm:w-6.5 sm:h-6.5 mland:w-5 mland:h-5 rounded-full border-2 transition-transform shrink-0 ${
                selected
                  ? 'border-amber-300 scale-115 shadow-md ring-2 ring-amber-400/40'
                  : item.color === '#ffffff'
                  ? 'border-amber-200/45 hover:scale-105'
                  : 'border-amber-100/20 hover:scale-105'
              }`}
              style={{ backgroundColor: item.color }}
            />
          );
        })}

        {/* Unlimited Custom Color Wheel Picker */}
        <label
          title="Özel Renk Seç"
          className={`relative flex items-center gap-1.5 h-6.5 mland:h-5 px-2 rounded-full border cursor-pointer transition-colors shrink-0 ${
            isCustomColor && tool !== 'eraser'
              ? 'bg-amber-600/30 border-amber-300 text-amber-100'
              : 'bg-[#2a1a10] hover:bg-[#3b2517] border-amber-200/25 text-amber-100/85'
          }`}
        >
          <span
            className="w-3.5 h-3.5 mland:w-3 mland:h-3 rounded-full border border-white/40 shrink-0"
            style={{ backgroundColor: color }}
          />
          <Palette className="w-3.5 h-3.5 mland:w-3 mland:h-3 text-amber-300 shrink-0" />
          <span className="text-[10px] font-semibold hidden sm:inline mland:hidden whitespace-nowrap">
            Özel Renk
          </span>
          <input
            type="color"
            value={color}
            aria-label="Özel renk seç"
            onChange={(e) => {
              if (tool === 'eraser') onSelectTool('freehand');
              onSelectColor(e.target.value);
            }}
            className="sr-only"
          />
        </label>
      </div>
    </div>
  );
}

interface DrawingSidebarToolsProps {
  tool: DrawToolKind;
  color: string;
  brushSize: number;
  shapeFilled: boolean;
  disabled?: boolean;
  canUndo: boolean;
  canClear: boolean;
  onSelectTool: (tool: DrawToolKind) => void;
  onSelectColor: (color: string) => void;
  onSelectBrushSize: (size: number) => void;
  onToggleShapeFilled: () => void;
  onUndo: () => void;
  onClear: () => void;
}

export function DrawingSidebarTools({
  tool,
  color,
  brushSize,
  shapeFilled,
  disabled = false,
  canUndo,
  canClear,
  onSelectTool,
  onSelectColor,
  onSelectBrushSize,
  onToggleShapeFilled,
  onUndo,
  onClear,
}: DrawingSidebarToolsProps) {
  const showFillToggle = supportsFillToggle(tool);
  const isCustomColor = !DRAW_PALETTE.some(
    (p) => p.color.toLowerCase() === color.toLowerCase()
  );

  return (
    <div className="space-y-2.5 mland:space-y-1.5">
      {/* 8 Drawing Tools (4x2 Grid) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-semibold text-amber-200/65">Araçlar</span>
          {showFillToggle && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                sound.playWoodTap(450, 0.04);
                onToggleShapeFilled();
              }}
              className={`px-1.5 py-0.5 rounded border text-[10px] font-bold transition-colors ${
                shapeFilled
                  ? 'bg-amber-600/35 border-amber-400/60 text-amber-200'
                  : 'bg-[#140c08] border-amber-200/15 text-amber-200/75'
              }`}
            >
              {shapeFilled ? 'İçi Dolu' : 'Çerçeve'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1">
          {TOOL_BUTTONS.map(({ id, label, Icon }) => {
            const active = tool === id;
            return (
              <button
                key={id}
                type="button"
                disabled={disabled}
                title={label}
                aria-label={label}
                onClick={() => {
                  sound.playWoodTap(420, 0.04);
                  onSelectTool(id);
                }}
                className={`py-1.5 mland:py-1 rounded-lg border flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-amber-500 text-[#180f0a] border-amber-300 shadow-sm'
                    : 'bg-[#140c08] border-amber-200/12 text-amber-100/80 hover:bg-[#2a1a10]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>
      </div>

      {/* 17 Colors + Custom Color Picker */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-semibold text-amber-200/65">Renkler</span>
          <label
            title="Özel Renk Seç"
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer transition-colors ${
              disabled ? 'opacity-45 pointer-events-none' : ''
            } ${
              isCustomColor && tool !== 'eraser'
                ? 'bg-amber-600/30 border-amber-300 text-amber-100'
                : 'bg-[#140c08] hover:bg-[#2a1a10] border-amber-200/20 text-amber-200/80'
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/40"
              style={{ backgroundColor: color }}
            />
            <Palette className="w-3 h-3 text-amber-300" />
            <span>Özel</span>
            <input
              type="color"
              disabled={disabled}
              value={color}
              aria-label="Özel renk seç"
              onChange={(e) => {
                if (tool === 'eraser') onSelectTool('freehand');
                onSelectColor(e.target.value);
              }}
              className="sr-only"
            />
          </label>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {DRAW_PALETTE.map((p) => {
            const active =
              tool !== 'eraser' && color.toLowerCase() === p.color.toLowerCase();
            return (
              <button
                key={p.color}
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (tool === 'eraser') onSelectTool('freehand');
                  onSelectColor(p.color);
                }}
                title={p.label}
                aria-label={p.label}
                className={`h-6 mland:h-5 rounded-md border transition-transform ${
                  active
                    ? 'scale-105 ring-2 ring-amber-400 border-white'
                    : p.color === '#ffffff'
                    ? 'border-amber-200/45 hover:scale-105'
                    : 'border-white/20 hover:scale-105'
                }`}
                style={{ backgroundColor: p.color }}
              />
            );
          })}
        </div>
      </div>

      {/* Brush Sizes */}
      <div className={`space-y-1 transition-opacity ${tool === 'fill' ? 'opacity-40 pointer-events-none' : ''}`}>
        <div className="text-[11px] font-semibold text-amber-200/65">Kalınlık</div>
        <div className="grid grid-cols-4 gap-1">
          {DRAW_BRUSH_SIZES.map((b) => (
            <button
              key={b.size}
              type="button"
              disabled={disabled}
              title={b.label}
              onClick={() => onSelectBrushSize(b.size)}
              className={`py-1.5 mland:py-1 rounded-lg border flex items-center justify-center ${
                brushSize === b.size
                  ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                  : 'bg-[#140c08] border-amber-200/12 text-amber-200/65'
              }`}
            >
              <span
                className={`${b.dotClass} rounded-full`}
                style={{ backgroundColor: tool === 'eraser' ? '#e7e5e4' : color }}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Undo & Clear */}
      <div className="grid grid-cols-2 gap-1">
        <button
          type="button"
          disabled={disabled || !canUndo}
          onClick={() => {
            sound.playWoodTap(300, 0.06);
            onUndo();
          }}
          title="Geri Al"
          className="py-1.5 mland:py-1 rounded-lg border bg-[#140c08] border-amber-200/15 text-amber-100 hover:bg-[#2a1a10] disabled:opacity-40 flex items-center justify-center gap-1 text-[11px] font-semibold"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Geri Al</span>
        </button>
        <button
          type="button"
          disabled={disabled || !canClear}
          onClick={() => {
            sound.playWoodTap(240, 0.07);
            onClear();
          }}
          title="Temizle"
          className="py-1.5 mland:py-1 rounded-lg border bg-[#140c08] border-amber-200/15 text-red-200 hover:bg-red-950/50 disabled:opacity-40 flex items-center justify-center gap-1 text-[11px] font-semibold"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Temizle</span>
        </button>
      </div>
    </div>
  );
}

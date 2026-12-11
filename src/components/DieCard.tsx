import { ComputedDie, CornerMode, DieItem, HexagonOrientation, ShapeKind, TriangleOrientation } from '../types/die';
import { fmt3 } from '../lib/metrics';

interface DieCardProps {
  die: DieItem;
  isSelected: boolean;
  hasError: boolean;
  computed: ComputedDie | null;
  canRemove: boolean;
  onSelect: () => void;
  onCopy: () => void;
  onRemove: () => void;
  onChange: (updated: DieItem) => void;
}

const inputCls =
  'w-full min-h-[44px] px-2.5 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#141518] text-sm text-[#1b1c1e] dark:text-[#f0f0ed] tabular-nums focus:outline-none focus:border-[#1b1c1e] dark:focus:border-[#f0f0ed]';

const labelCls = 'block text-[11px] font-medium text-[#55575b] dark:text-[#a0a3a8] mb-1 truncate';

export function DieCard({
  die,
  isSelected,
  hasError,
  computed,
  canRemove,
  onSelect,
  onCopy,
  onRemove,
  onChange,
}: DieCardProps) {
  const updateField = (patch: Partial<DieItem>) => {
    onChange({ ...die, ...patch } as DieItem);
  };

  let summaryLine = '';
  if (hasError || !computed) {
    summaryLine = 'Needs attention — see validation report';
  } else if (die.tab === 'cylinder') {
    summaryLine = `Repeat ${fmt3(computed.repeat!)} mm · gap around ${fmt3(computed.gapAround)} mm · ${computed.totalUps} ups · die ${fmt3(computed.Wg)} × ${fmt3(computed.Hg)} mm`;
  } else {
    summaryLine = `Gap around ${fmt3(computed.gapAround)} mm · ${computed.totalUps} ups · die ${fmt3(computed.Wg)} × ${fmt3(computed.Hg)} mm`;
  }

  return (
    <div
      className={`rounded bg-[#f4f4f2] dark:bg-[#1d1f23] p-3 transition-colors ${
        isSelected
          ? 'border-2 border-[#e0262b]'
          : 'border border-[#d9d9d5] dark:border-[#2e3035]'
      }`}
    >
      {/* Header row */}
      <div className="flex items-center gap-1.5 mb-3">
        <input
          type="text"
          value={die.name}
          onChange={(e) => updateField({ name: e.target.value })}
          placeholder="Name / article no."
          aria-label="Name or article number"
          className="flex-1 min-w-0 min-h-[44px] px-2.5 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#141518] text-sm font-medium text-[#1b1c1e] dark:text-[#f0f0ed] focus:outline-none focus:border-[#1b1c1e] dark:focus:border-[#f0f0ed]"
        />
        <button
          type="button"
          onClick={onSelect}
          className={`min-h-[44px] px-2.5 rounded border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isSelected
              ? 'border-[#1b1c1e] dark:border-[#f0f0ed] bg-[#1b1c1e] dark:bg-[#f0f0ed] text-white dark:text-[#1b1c1e]'
              : 'border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#23252a] text-[#1b1c1e] dark:text-[#f0f0ed] hover:bg-[#eaeae6] dark:hover:bg-[#2c2f36]'
          }`}
        >
          View
        </button>
        <button
          type="button"
          onClick={onCopy}
          className="min-h-[44px] px-2.5 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#23252a] text-xs font-medium text-[#1b1c1e] dark:text-[#f0f0ed] hover:bg-[#eaeae6] dark:hover:bg-[#2c2f36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Copy
        </button>
        <button
          type="button"
          onClick={onRemove}
          disabled={!canRemove}
          aria-label="Remove die"
          title="Remove die"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#23252a] text-sm font-medium text-[#1b1c1e] dark:text-[#f0f0ed] hover:text-[#e0262b] hover:border-[#e0262b] disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Inputs in 3-column grid */}
      {die.tab === 'cylinder' && (
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className={labelCls}>Width (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.width}
              onChange={(e) => updateField({ width: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Height (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.height}
              onChange={(e) => updateField({ height: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Corner (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.corner}
              onChange={(e) => updateField({ corner: e.target.value })}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Across ups</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.across}
              onChange={(e) => updateField({ across: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Down ups</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.down}
              onChange={(e) => updateField({ down: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Cylinder (T)</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.teeth}
              onChange={(e) => updateField({ teeth: e.target.value })}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Gap across (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.gapAcross}
              onChange={(e) => updateField({ gapAcross: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Qty (optional)</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.qty}
              onChange={(e) => updateField({ qty: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      )}

      {die.tab === 'flat' && (
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className={labelCls}>Width (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.width}
              onChange={(e) => updateField({ width: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Height (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.height}
              onChange={(e) => updateField({ height: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Corner (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.corner}
              onChange={(e) => updateField({ corner: e.target.value })}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Across ups</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.across}
              onChange={(e) => updateField({ across: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Down ups</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.down}
              onChange={(e) => updateField({ down: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Gap across (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.gapAcross}
              onChange={(e) => updateField({ gapAcross: e.target.value })}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Gap around (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.gapAround}
              onChange={(e) => updateField({ gapAround: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Qty (optional)</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.qty}
              onChange={(e) => updateField({ qty: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      )}

      {die.tab === 'shape' && (
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className={labelCls}>Shape</label>
            <select
              value={die.shape}
              onChange={(e) => updateField({ shape: e.target.value as ShapeKind })}
              className={inputCls}
            >
              <option value="rectangle">Rectangle</option>
              <option value="circle">Circle</option>
              <option value="triangle">Triangle</option>
              <option value="hexagon">Hexagon</option>
            </select>
          </div>

          {die.shape !== 'circle' && (
            <div>
              <label className={labelCls}>Corner</label>
              <select
                value={die.cornerMode}
                onChange={(e) => updateField({ cornerMode: e.target.value as CornerMode })}
                className={inputCls}
              >
                <option value="">Choose…</option>
                <option value="sharp">Sharp</option>
                <option value="round">Round</option>
                <option value="cut">Cut</option>
              </select>
            </div>
          )}

          {die.shape !== 'circle' && (die.cornerMode === 'round' || die.cornerMode === 'cut') && (
            <div>
              <label className={labelCls}>
                {die.cornerMode === 'round' ? 'Corner radius (mm)' : 'Corner cut (mm)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={die.cornerValue}
                onChange={(e) => updateField({ cornerValue: e.target.value })}
                className={inputCls}
              />
            </div>
          )}

          {die.shape === 'triangle' && (
            <div>
              <label className={labelCls}>Orientation</label>
              <select
                value={die.triangleOrientation}
                onChange={(e) =>
                  updateField({ triangleOrientation: e.target.value as TriangleOrientation })
                }
                className={inputCls}
              >
                <option value="point_up">Point up</option>
                <option value="point_down">Point down</option>
              </select>
            </div>
          )}

          {die.shape === 'hexagon' && (
            <div>
              <label className={labelCls}>Orientation</label>
              <select
                value={die.hexagonOrientation}
                onChange={(e) =>
                  updateField({ hexagonOrientation: e.target.value as HexagonOrientation })
                }
                className={inputCls}
              >
                <option value="points_across">Points across</option>
                <option value="points_around">Points around</option>
              </select>
            </div>
          )}

          {die.shape === 'circle' ? (
            <div>
              <label className={labelCls}>Diameter (mm)</label>
              <input
                type="text"
                inputMode="decimal"
                value={die.diameter}
                onChange={(e) => updateField({ diameter: e.target.value })}
                className={inputCls}
              />
            </div>
          ) : (
            <>
              <div>
                <label className={labelCls}>Width (mm)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={die.width}
                  onChange={(e) => updateField({ width: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Height (mm)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={die.height}
                  onChange={(e) => updateField({ height: e.target.value })}
                  className={inputCls}
                />
              </div>
            </>
          )}

          <div>
            <label className={labelCls}>Across ups</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.across}
              onChange={(e) => updateField({ across: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Down ups</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.down}
              onChange={(e) => updateField({ down: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Gap across (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.gapAcross}
              onChange={(e) => updateField({ gapAcross: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Gap around (mm)</label>
            <input
              type="text"
              inputMode="decimal"
              value={die.gapAround}
              onChange={(e) => updateField({ gapAround: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Qty (optional)</label>
            <input
              type="text"
              inputMode="numeric"
              value={die.qty}
              onChange={(e) => updateField({ qty: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      )}

      {/* Calculated summary */}
      <p
        className={`mt-2.5 text-xs tabular-nums ${
          hasError || !computed
            ? 'text-[#e0262b] font-medium'
            : 'text-[#55575b] dark:text-[#a0a3a8]'
        }`}
      >
        {summaryLine}
      </p>
    </div>
  );
}

import { ChangeEvent, useState } from 'react';
import { ReferenceOverlay } from '../types/die';
import { loadReferenceFile } from '../lib/referenceLoader';
import { fmt3 } from '../lib/metrics';

interface ReferenceBoxProps {
  reference: ReferenceOverlay | null;
  onChangeReference: (ref: ReferenceOverlay | null) => void;
  onAddDetectedTie: (detected: NonNullable<ReferenceOverlay['detected']>) => void;
}

export function ReferenceBox({
  reference,
  onChangeReference,
  onAddDetectedTie,
}: ReferenceBoxProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const loaded = await loadReferenceFile(file);
      onChangeReference(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reference file.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded border border-[#d9d9d5] dark:border-[#2e3035] bg-[#f4f4f2] dark:bg-[#1d1f23] p-3.5">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2 className="font-heading text-sm font-semibold text-[#1b1c1e] dark:text-[#f0f0ed]">
          Reference format
        </h2>
        {reference && (
          <button
            type="button"
            onClick={() => onChangeReference(null)}
            className="text-xs text-[#636569] dark:text-[#a0a3a8] hover:text-[#e0262b] underline cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      <p className="text-xs text-[#55575b] dark:text-[#a0a3a8] leading-relaxed mb-2.5">
        Built-in master: Magnet Dies 38 × 28 mm 85T Cylinder (6 × 9 ups, 2 mm corner, 3 mm gap
        across, 1.986 mm calculated gap around — note: the master reference table prints 1.936 mm).
      </p>

      <label className="block">
        <span className="sr-only">Upload reference PDF, SVG, PNG or JPG</span>
        <input
          type="file"
          accept=".pdf,.ai,.svg,.png,.jpg,.jpeg,application/pdf,image/svg+xml,image/png,image/jpeg"
          onChange={handleFile}
          className="block w-full min-h-[44px] text-xs text-[#1b1c1e] dark:text-[#f0f0ed] file:mr-3 file:min-h-[44px] file:px-3 file:rounded file:border file:border-[#d9d9d5] dark:file:border-[#34373d] file:bg-white dark:file:bg-[#23252a] file:text-xs file:font-medium file:text-[#1b1c1e] dark:file:text-[#f0f0ed] hover:file:bg-[#eaeae6] dark:hover:file:bg-[#2c2f36] cursor-pointer"
        />
      </label>

      {loading && (
        <p className="text-xs text-[#55575b] dark:text-[#a0a3a8] mt-2">
          Reading reference drawing…
        </p>
      )}
      {error && <p className="text-xs text-[#e0262b] mt-2">{error}</p>}

      {reference && (
        <div className="mt-3 pt-3 border-t border-[#d9d9d5] dark:border-[#2e3035] space-y-2.5">
          <div className="text-xs text-[#55575b] dark:text-[#a0a3a8] flex items-center justify-between gap-2">
            <span className="truncate font-medium text-[#1b1c1e] dark:text-[#f0f0ed]">
              {reference.fileName}
            </span>
            <span className="tabular-nums shrink-0">
              {fmt3(reference.widthMm)} × {fmt3(reference.heightMm)} mm
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#1b1c1e] dark:text-[#f0f0ed] min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={reference.showUnderPreview}
                onChange={(e) =>
                  onChangeReference({ ...reference, showUnderPreview: e.target.checked })
                }
                className="w-4 h-4 accent-[#1b1c1e] dark:accent-[#f0f0ed]"
              />
              <span>Show under preview</span>
            </label>

            <label className="flex items-center gap-2 text-xs text-[#55575b] dark:text-[#a0a3a8]">
              <span>Opacity</span>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={reference.opacity}
                onChange={(e) =>
                  onChangeReference({ ...reference, opacity: Number(e.target.value) })
                }
                className="w-20 accent-[#1b1c1e] dark:accent-[#f0f0ed]"
              />
              <span className="tabular-nums w-7 text-right">{reference.opacity.toFixed(2)}</span>
            </label>
          </div>

          {reference.detected && (
            <div className="pt-2 border-t border-[#d9d9d5] dark:border-[#2e3035] space-y-2">
              <p className="text-xs text-[#55575b] dark:text-[#a0a3a8] tabular-nums">
                Detected:{' '}
                {[
                  reference.detected.width && reference.detected.height
                    ? `${reference.detected.width} × ${reference.detected.height} mm`
                    : null,
                  reference.detected.teeth ? `${reference.detected.teeth}T` : null,
                  reference.detected.across && reference.detected.down
                    ? `${reference.detected.across} × ${reference.detected.down} ups`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <button
                type="button"
                onClick={() => onAddDetectedTie(reference.detected!)}
                className="w-full min-h-[44px] px-3 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#23252a] text-xs font-semibold text-[#1b1c1e] dark:text-[#f0f0ed] hover:bg-[#eaeae6] dark:hover:bg-[#2c2f36] transition-colors cursor-pointer"
              >
                Add as new tie box
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

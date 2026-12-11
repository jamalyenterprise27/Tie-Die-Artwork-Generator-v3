import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { ShopSettings } from '../types/die';

interface ShopSettingsPanelProps {
  settings: ShopSettings;
  onChange: (updated: ShopSettings) => void;
}

export function ShopSettingsPanel({ settings, onChange }: ShopSettingsPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded border border-[#d9d9d5] dark:border-[#2e3035] bg-[#f4f4f2] dark:bg-[#1d1f23]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between text-left font-heading text-sm font-semibold text-[#1b1c1e] dark:text-[#f0f0ed] cursor-pointer"
      >
        <span>Shop settings</span>
        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {open && (
        <div className="px-3.5 pb-3.5 pt-1 border-t border-[#d9d9d5] dark:border-[#2e3035] space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-[#55575b] dark:text-[#a0a3a8] mb-1">
                Tooth pitch (mm)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={settings.toothPitch}
                onChange={(e) => onChange({ ...settings, toothPitch: e.target.value })}
                className="w-full min-h-[44px] px-2.5 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#141518] text-sm text-[#1b1c1e] dark:text-[#f0f0ed] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#55575b] dark:text-[#a0a3a8] mb-1">
                Max web (mm)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={settings.maxWeb}
                onChange={(e) => onChange({ ...settings, maxWeb: e.target.value })}
                className="w-full min-h-[44px] px-2.5 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#141518] text-sm text-[#1b1c1e] dark:text-[#f0f0ed] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#55575b] dark:text-[#a0a3a8] mb-1">
                Side trim (mm)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={settings.sideTrim}
                onChange={(e) => onChange({ ...settings, sideTrim: e.target.value })}
                className="w-full min-h-[44px] px-2.5 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#141518] text-sm text-[#1b1c1e] dark:text-[#f0f0ed] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#55575b] dark:text-[#a0a3a8] mb-1">
              Magnetic cylinders you own (teeth)
            </label>
            <textarea
              rows={2}
              value={settings.cylindersText}
              onChange={(e) => onChange({ ...settings, cylindersText: e.target.value })}
              className="w-full px-2.5 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#141518] text-sm text-[#1b1c1e] dark:text-[#f0f0ed] tabular-nums"
            />
          </div>

          <label className="flex items-center gap-2.5 min-h-[44px] text-sm text-[#1b1c1e] dark:text-[#f0f0ed] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.dieLinesOverprint}
              onChange={(e) =>
                onChange({ ...settings, dieLinesOverprint: e.target.checked })
              }
              className="w-4 h-4 accent-[#1b1c1e] dark:accent-[#f0f0ed]"
            />
            <span>Die lines overprint (shop rule)</span>
          </label>
        </div>
      )}
    </section>
  );
}

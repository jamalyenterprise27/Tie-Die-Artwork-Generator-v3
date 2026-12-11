import { Moon, Sun } from 'lucide-react';

interface HeaderProps {
  exportsUnlocked: boolean;
  hasErrors: boolean;
  statusMessage: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onGenerate: () => void;
  onExportPdf: () => void;
  onExportSvg: () => void;
  onCopySpec: () => void;
}

export function Header({
  exportsUnlocked,
  hasErrors,
  statusMessage,
  isDark,
  onToggleTheme,
  onGenerate,
  onExportPdf,
  onExportSvg,
  onCopySpec,
}: HeaderProps) {
  const canExport = exportsUnlocked && !hasErrors;

  return (
    <header className="border-b border-[#d9d9d5] dark:border-[#2e3035] bg-white dark:bg-[#18191c] px-4 sm:px-6 py-4">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-[#1b1c1e] dark:text-[#f0f0ed]">
            Tie Die Artwork Generator
          </h1>
          <p className="text-sm text-[#636569] dark:text-[#a0a3a8] mt-0.5">
            Master reference: Magnet Dies 38 × 28 mm 85T Cylinder
          </p>
        </div>

        <div className="flex flex-col items-stretch lg:items-end gap-1.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded border border-[#d9d9d5] dark:border-[#34373d] bg-[#f4f4f2] dark:bg-[#23252a] text-[#1b1c1e] dark:text-[#f0f0ed] hover:bg-[#eaeae6] dark:hover:bg-[#2c2f36] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onGenerate}
              className="min-h-[44px] px-4 py-2 rounded bg-[#1b1c1e] dark:bg-[#f0f0ed] text-white dark:text-[#1b1c1e] text-sm font-semibold hover:bg-[#323438] dark:hover:bg-[#d9d9d5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Generate artwork
            </button>

            <button
              type="button"
              onClick={onExportPdf}
              disabled={!canExport}
              className="min-h-[44px] px-4 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#23252a] text-[#1b1c1e] dark:text-[#f0f0ed] text-sm font-medium hover:bg-[#f4f4f2] dark:hover:bg-[#2c2f36] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Export PDF
            </button>

            <button
              type="button"
              onClick={onExportSvg}
              disabled={!canExport}
              className="min-h-[44px] px-4 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-white dark:bg-[#23252a] text-[#1b1c1e] dark:text-[#f0f0ed] text-sm font-medium hover:bg-[#f4f4f2] dark:hover:bg-[#2c2f36] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Export SVG
            </button>

            <button
              type="button"
              onClick={onCopySpec}
              className="min-h-[44px] px-4 py-2 rounded border border-[#d9d9d5] dark:border-[#34373d] bg-[#f4f4f2] dark:bg-[#23252a] text-[#1b1c1e] dark:text-[#f0f0ed] text-sm font-medium hover:bg-[#eaeae6] dark:hover:bg-[#2c2f36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Copy spec
            </button>
          </div>

          <p className="text-xs text-[#636569] dark:text-[#a0a3a8] lg:text-right min-h-[18px]">
            {statusMessage}
          </p>
        </div>
      </div>
    </header>
  );
}

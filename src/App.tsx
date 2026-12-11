import { useEffect, useMemo, useState } from 'react';
import {
  CylinderDie,
  DieItem,
  DieTab,
  FlatDie,
  ReferenceOverlay,
  ShapeDie,
  ShopSettings,
} from './types/die';
import { validateTabDies } from './lib/validation';
import {
  buildDrawingSheet,
  buildStandaloneSvgString,
  getExportBaseName,
} from './lib/drawingSheet';
import { buildCmykPdf } from './lib/pdfExport';
import { Header } from './components/Header';
import { ReferenceBox } from './components/ReferenceBox';
import { DieCard } from './components/DieCard';
import { ShopSettingsPanel } from './components/ShopSettingsPanel';
import { StagePreview } from './components/StagePreview';

const STORAGE_KEY = 'tie-die-artwork-generator-v1';
const THEME_KEY = 'tie-die-theme';

const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  toothPitch: '3.175',
  maxWeb: '350',
  sideTrim: '20',
  cylindersText: '64, 66, 68, 70, 74, 76, 78, 84, 88, 92, 95, 98, 100, 102, 104, 116, 200',
  dieLinesOverprint: true,
};

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function createInitialCylinderDie(): CylinderDie {
  return {
    id: 'tie-01',
    tab: 'cylinder',
    name: 'Tie 01',
    width: '38',
    height: '28',
    corner: '2',
    across: '6',
    down: '9',
    teeth: '85',
    gapAcross: '3',
    qty: '',
  };
}

function createEmptyCylinderDie(): CylinderDie {
  return {
    id: uid(),
    tab: 'cylinder',
    name: '',
    width: '',
    height: '',
    corner: '',
    across: '',
    down: '',
    teeth: '',
    gapAcross: '',
    qty: '',
  };
}

function createEmptyFlatDie(): FlatDie {
  return {
    id: uid(),
    tab: 'flat',
    name: '',
    width: '',
    height: '',
    corner: '',
    across: '',
    down: '',
    gapAcross: '',
    gapAround: '',
    qty: '',
  };
}

function createEmptyShapeDie(): ShapeDie {
  return {
    id: uid(),
    tab: 'shape',
    name: '',
    shape: 'rectangle',
    width: '',
    height: '',
    diameter: '',
    cornerMode: '',
    cornerValue: '',
    triangleOrientation: 'point_up',
    hexagonOrientation: 'points_across',
    across: '',
    down: '',
    gapAcross: '',
    gapAround: '',
    qty: '',
  };
}

interface PersistedState {
  activeTab: Exclude<DieTab, 'box'>;
  cylinderDies: CylinderDie[];
  flatDies: FlatDie[];
  shapeDies: ShapeDie[];
  selectedByTab: Record<Exclude<DieTab, 'box'>, string>;
  shopSettings: ShopSettings;
}

function loadInitialState(): PersistedState {
  const initialCyl = createInitialCylinderDie();
  const initialFlat = createEmptyFlatDie();
  const initialShape = createEmptyShapeDie();

  const fallback: PersistedState = {
    activeTab: 'cylinder',
    cylinderDies: [initialCyl],
    flatDies: [initialFlat],
    shapeDies: [initialShape],
    selectedByTab: {
      cylinder: initialCyl.id,
      flat: initialFlat.id,
      shape: initialShape.id,
    },
    shopSettings: DEFAULT_SHOP_SETTINGS,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const cylinderDies =
      Array.isArray(parsed.cylinderDies) && parsed.cylinderDies.length > 0
        ? parsed.cylinderDies
        : fallback.cylinderDies;
    const flatDies =
      Array.isArray(parsed.flatDies) && parsed.flatDies.length > 0
        ? parsed.flatDies
        : fallback.flatDies;
    const shapeDies =
      Array.isArray(parsed.shapeDies) && parsed.shapeDies.length > 0
        ? parsed.shapeDies
        : fallback.shapeDies;

    const activeTab: Exclude<DieTab, 'box'> =
      parsed.activeTab === 'flat' || parsed.activeTab === 'shape' ? parsed.activeTab : 'cylinder';

    return {
      activeTab,
      cylinderDies,
      flatDies,
      shapeDies,
      selectedByTab: {
        cylinder: parsed.selectedByTab?.cylinder || cylinderDies[0].id,
        flat: parsed.selectedByTab?.flat || flatDies[0].id,
        shape: parsed.selectedByTab?.shape || shapeDies[0].id,
      },
      shopSettings: {
        ...DEFAULT_SHOP_SETTINGS,
        ...(parsed.shopSettings ?? {}),
      },
    };
  } catch {
    return fallback;
  }
}

function triggerDownload(content: string, mime: string, filename: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [reference, setReference] = useState<ReferenceOverlay | null>(null);
  const [exportsUnlocked, setExportsUnlocked] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    'Press Generate artwork to unlock PDF and SVG exports.'
  );
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const currentDies: DieItem[] = useMemo(() => {
    if (state.activeTab === 'cylinder') return state.cylinderDies;
    if (state.activeTab === 'flat') return state.flatDies;
    return state.shapeDies;
  }, [state.activeTab, state.cylinderDies, state.flatDies, state.shapeDies]);

  const selectedId = useMemo(() => {
    const candidate = state.selectedByTab[state.activeTab];
    return currentDies.some((d) => d.id === candidate) ? candidate : currentDies[0]?.id ?? '';
  }, [state.activeTab, state.selectedByTab, currentDies]);

  const validation = useMemo(
    () => validateTabDies(state.activeTab, currentDies, state.shopSettings),
    [state.activeTab, currentDies, state.shopSettings]
  );

  const markChanged = (nextState: PersistedState) => {
    setState(nextState);
    setExportsUnlocked(false);
    setStatusMessage('Changed — press Generate artwork to unlock the exports.');
  };

  const setSelectedForTab = (tab: Exclude<DieTab, 'box'>, id: string) => {
    setState((prev) => ({
      ...prev,
      selectedByTab: { ...prev.selectedByTab, [tab]: id },
    }));
  };

  const handleTabClick = (tab: DieTab) => {
    if (tab === 'box') {
      setStatusMessage('Box die is coming soon — it is still being worked on.');
      return;
    }
    setState((prev) => ({ ...prev, activeTab: tab }));
    setExportsUnlocked(false);
    setStatusMessage('Changed — press Generate artwork to unlock the exports.');
  };

  const updateCurrentDies = (updater: (dies: DieItem[]) => DieItem[], newSelectedId?: string) => {
    setState((prev) => {
      const tab = prev.activeTab;
      const nextList = updater(
        tab === 'cylinder' ? prev.cylinderDies : tab === 'flat' ? prev.flatDies : prev.shapeDies
      );
      const nextSel =
        newSelectedId ??
        (nextList.some((d) => d.id === prev.selectedByTab[tab])
          ? prev.selectedByTab[tab]
          : nextList[0]?.id ?? '');
      const next: PersistedState = {
        ...prev,
        cylinderDies: tab === 'cylinder' ? (nextList as CylinderDie[]) : prev.cylinderDies,
        flatDies: tab === 'flat' ? (nextList as FlatDie[]) : prev.flatDies,
        shapeDies: tab === 'shape' ? (nextList as ShapeDie[]) : prev.shapeDies,
        selectedByTab: { ...prev.selectedByTab, [tab]: nextSel },
      };
      return next;
    });
    setExportsUnlocked(false);
    setStatusMessage('Changed — press Generate artwork to unlock the exports.');
  };

  const handleAddDie = () => {
    const newDie =
      state.activeTab === 'cylinder'
        ? createEmptyCylinderDie()
        : state.activeTab === 'flat'
        ? createEmptyFlatDie()
        : createEmptyShapeDie();
    updateCurrentDies((list) => [...list, newDie], newDie.id);
  };

  const handleCopyDie = (die: DieItem) => {
    const clone: DieItem = {
      ...die,
      id: uid(),
      name: die.name.trim() ? `${die.name.trim()} copy` : '',
    };
    updateCurrentDies((list) => {
      const idx = list.findIndex((d) => d.id === die.id);
      const next = [...list];
      next.splice(idx + 1, 0, clone);
      return next;
    }, clone.id);
  };

  const handleRemoveDie = (id: string) => {
    if (currentDies.length <= 1) return;
    updateCurrentDies((list) => list.filter((d) => d.id !== id));
  };

  const handleAddDetectedTie = (detected: NonNullable<ReferenceOverlay['detected']>) => {
    if (detected.teeth) {
      const newDie: CylinderDie = {
        id: uid(),
        tab: 'cylinder',
        name: `Tie ${String(state.cylinderDies.length + 1).padStart(2, '0')}`,
        width: detected.width ?? '',
        height: detected.height ?? '',
        corner: '',
        across: detected.across ?? '',
        down: detected.down ?? '',
        teeth: detected.teeth,
        gapAcross: '',
        qty: '',
      };
      markChanged({
        ...state,
        activeTab: 'cylinder',
        cylinderDies: [...state.cylinderDies, newDie],
        selectedByTab: { ...state.selectedByTab, cylinder: newDie.id },
      });
    } else {
      const newDie: FlatDie = {
        id: uid(),
        tab: 'flat',
        name: `Flat ${String(state.flatDies.length + 1).padStart(2, '0')}`,
        width: detected.width ?? '',
        height: detected.height ?? '',
        corner: '',
        across: detected.across ?? '',
        down: detected.down ?? '',
        gapAcross: '',
        gapAround: '',
        qty: '',
      };
      markChanged({
        ...state,
        activeTab: 'flat',
        flatDies: [...state.flatDies, newDie],
        selectedByTab: { ...state.selectedByTab, flat: newDie.id },
      });
    }
  };

  const handleGenerate = () => {
    if (validation.hasErrors) {
      setExportsUnlocked(false);
      setStatusMessage(
        `${validation.errors.length} validation error${validation.errors.length === 1 ? '' : 's'} — fix before exporting.`
      );
      return;
    }
    setExportsUnlocked(true);
    setStatusMessage(
      `Artwork ready for ${currentDies.length} ${currentDies.length === 1 ? 'die' : 'dies'} — PDF & SVG exports unlocked.`
    );
  };

  const handleExportPdf = () => {
    if (!exportsUnlocked || validation.hasErrors) return;
    const sheets = currentDies
      .map((d) => {
        const c = validation.computedMap[d.id];
        return c ? buildDrawingSheet(d, c) : null;
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    if (sheets.length === 0) return;

    const title = currentDies.length === 1 ? currentDies[0].name.trim() || 'Tie Die' : 'All Dies';
    const pdfContent = buildCmykPdf(sheets, title, state.shopSettings.dieLinesOverprint);
    const filename = `${getExportBaseName(
      state.activeTab,
      currentDies,
      validation.computedMap,
      selectedId,
      true
    )}.pdf`;

    triggerDownload(pdfContent, 'application/pdf', filename);
    setStatusMessage(`Exported ${filename}`);
  };

  const handleExportSvg = () => {
    if (!exportsUnlocked || validation.hasErrors) return;
    const target = currentDies.find((d) => d.id === selectedId) ?? currentDies[0];
    if (!target) return;
    const comp = validation.computedMap[target.id];
    if (!comp) return;

    const sheet = buildDrawingSheet(target, comp);
    const svgContent = buildStandaloneSvgString(sheet);
    const filename = `${getExportBaseName(
      state.activeTab,
      currentDies,
      validation.computedMap,
      target.id,
      false
    )}.svg`;

    triggerDownload(svgContent, 'image/svg+xml;charset=utf-8', filename);
    setStatusMessage(`Exported ${filename}`);
  };

  const handleCopySpec = async () => {
    const spec = {
      shopSettings: state.shopSettings,
      tab: state.activeTab,
      dies: currentDies.map((d) => {
        const comp = validation.computedMap[d.id];
        return {
          name: d.name,
          type: d.tab,
          ...(d.tab === 'cylinder'
            ? {
                width: d.width,
                height: d.height,
                corner: d.corner,
                teeth: d.teeth,
                repeatMm: comp?.repeat ?? null,
              }
            : d.tab === 'flat'
            ? {
                width: d.width,
                height: d.height,
                corner: d.corner,
                gapAround: d.gapAround,
              }
            : {
                shape: d.shape,
                cornerMode: d.cornerMode,
                cornerValue: d.cornerValue,
                orientation:
                  d.shape === 'triangle'
                    ? d.triangleOrientation
                    : d.shape === 'hexagon'
                    ? d.hexagonOrientation
                    : null,
                width: d.shape === 'circle' ? d.diameter : d.width,
                height: d.shape === 'circle' ? d.diameter : d.height,
                gapAround: d.gapAround,
              }),
          across: d.across,
          down: d.down,
          gapAcross: d.gapAcross,
          qty: d.qty || null,
          computed: comp
            ? {
                totalUps: comp.totalUps,
                gapAroundMm: comp.gapAround,
                dieWidthMm: comp.Wg,
                dieHeightMm: comp.Hg,
                webMm: comp.web,
              }
            : null,
        };
      }),
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(spec, null, 2));
      setStatusMessage('Spec copied.');
    } catch {
      setStatusMessage('Could not copy spec to clipboard.');
    }
  };

  const listHeading = state.activeTab === 'shape' ? 'Shape ties' : 'Tie boxes';
  const listNote =
    state.activeTab === 'cylinder'
      ? 'Gap around comes from the cylinder repeat (teeth × pitch).'
      : state.activeTab === 'flat'
      ? 'No cylinder: type both gaps.'
      : 'Rectangle, circle, triangle or hexagon, with sharp, round or cut corners. No cylinder: type both gaps.';

  return (
    <div className="min-h-screen bg-white dark:bg-[#121315] text-[#1b1c1e] dark:text-[#f0f0ed]">
      <Header
        exportsUnlocked={exportsUnlocked}
        hasErrors={validation.hasErrors}
        statusMessage={statusMessage}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onGenerate={handleGenerate}
        onExportPdf={handleExportPdf}
        onExportSvg={handleExportSvg}
        onCopySpec={handleCopySpec}
      />

      {/* Under 900px: stage on top, rail underneath. >= 900px: rail left (400px), stage right */}
      <main className="flex flex-col-reverse min-[900px]:flex-row gap-6 p-4 sm:p-6 items-start">
        {/* Left rail */}
        <aside className="w-full min-[900px]:w-[400px] min-[900px]:shrink-0 space-y-4">
          <ReferenceBox
            reference={reference}
            onChangeReference={setReference}
            onAddDetectedTie={handleAddDetectedTie}
          />

          {/* 2x2 Die type tabs */}
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Die type">
            <button
              type="button"
              role="tab"
              aria-selected={state.activeTab === 'cylinder'}
              onClick={() => handleTabClick('cylinder')}
              className={`min-h-[44px] px-3 py-2 rounded border text-left text-sm font-medium transition-colors cursor-pointer ${
                state.activeTab === 'cylinder'
                  ? 'border-[#1b1c1e] dark:border-[#f0f0ed] bg-[#1b1c1e] dark:bg-[#f0f0ed] text-white dark:text-[#1b1c1e]'
                  : 'border-[#d9d9d5] dark:border-[#2e3035] bg-[#f4f4f2] dark:bg-[#1d1f23] text-[#1b1c1e] dark:text-[#f0f0ed] hover:bg-[#eaeae6] dark:hover:bg-[#26292e]'
              }`}
            >
              Tie with cylinder
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={state.activeTab === 'flat'}
              onClick={() => handleTabClick('flat')}
              className={`min-h-[44px] px-3 py-2 rounded border text-left text-sm font-medium transition-colors cursor-pointer ${
                state.activeTab === 'flat'
                  ? 'border-[#1b1c1e] dark:border-[#f0f0ed] bg-[#1b1c1e] dark:bg-[#f0f0ed] text-white dark:text-[#1b1c1e]'
                  : 'border-[#d9d9d5] dark:border-[#2e3035] bg-[#f4f4f2] dark:bg-[#1d1f23] text-[#1b1c1e] dark:text-[#f0f0ed] hover:bg-[#eaeae6] dark:hover:bg-[#26292e]'
              }`}
            >
              Tie without cylinder
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={false}
              onClick={() => handleTabClick('box')}
              className="min-h-[44px] px-3 py-2 rounded border border-[#d9d9d5] dark:border-[#2e3035] bg-[#f4f4f2] dark:bg-[#1d1f23] text-left transition-colors hover:bg-[#eaeae6] dark:hover:bg-[#26292e] cursor-pointer"
            >
              <div className="text-sm font-medium text-[#1b1c1e] dark:text-[#f0f0ed]">Box die</div>
              <div className="text-[11px] font-medium text-[#9a5b00] dark:text-[#f0a830]">
                Coming soon
              </div>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={state.activeTab === 'shape'}
              onClick={() => handleTabClick('shape')}
              className={`min-h-[44px] px-3 py-2 rounded border text-left text-sm font-medium transition-colors cursor-pointer ${
                state.activeTab === 'shape'
                  ? 'border-[#1b1c1e] dark:border-[#f0f0ed] bg-[#1b1c1e] dark:bg-[#f0f0ed] text-white dark:text-[#1b1c1e]'
                  : 'border-[#d9d9d5] dark:border-[#2e3035] bg-[#f4f4f2] dark:bg-[#1d1f23] text-[#1b1c1e] dark:text-[#f0f0ed] hover:bg-[#eaeae6] dark:hover:bg-[#26292e]'
              }`}
            >
              Tie with shapes
            </button>
          </div>

          {/* List heading + note */}
          <div>
            <h2 className="font-heading text-base font-semibold text-[#1b1c1e] dark:text-[#f0f0ed]">
              {listHeading}
            </h2>
            <p className="text-xs text-[#636569] dark:text-[#a0a3a8] mt-0.5">{listNote}</p>
          </div>

          {/* Tie cards */}
          <div className="space-y-3">
            {currentDies.map((die) => (
              <DieCard
                key={die.id}
                die={die}
                isSelected={die.id === selectedId}
                hasError={validation.perDieHasError[die.id] ?? false}
                computed={validation.computedMap[die.id] ?? null}
                canRemove={currentDies.length > 1}
                onSelect={() => setSelectedForTab(state.activeTab, die.id)}
                onCopy={() => handleCopyDie(die)}
                onRemove={() => handleRemoveDie(die.id)}
                onChange={(updated) =>
                  updateCurrentDies((list) =>
                    list.map((item) => (item.id === die.id ? updated : item))
                  )
                }
              />
            ))}
          </div>

          {/* Add button */}
          <button
            type="button"
            onClick={handleAddDie}
            className="w-full min-h-[44px] px-4 py-2 rounded border border-dashed border-[#b8b8b2] dark:border-[#40434a] bg-white dark:bg-[#18191c] text-sm font-semibold text-[#1b1c1e] dark:text-[#f0f0ed] hover:bg-[#f4f4f2] dark:hover:bg-[#23252a] transition-colors cursor-pointer"
          >
            {state.activeTab === 'shape' ? '+ Add shape tie' : '+ Add tie box'}
          </button>

          {/* Shop settings */}
          <ShopSettingsPanel
            settings={state.shopSettings}
            onChange={(updated) => markChanged({ ...state, shopSettings: updated })}
          />
        </aside>

        {/* Right side: Stage */}
        <StagePreview
          dies={currentDies}
          selectedId={selectedId}
          onSelectDie={(id) => setSelectedForTab(state.activeTab, id)}
          computedMap={validation.computedMap}
          issues={validation.issues}
          reference={reference}
        />
      </main>
    </div>
  );
}

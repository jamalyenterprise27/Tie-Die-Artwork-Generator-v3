import { ComputedDie, DieItem, ReferenceOverlay, ValidationIssue } from '../types/die';
import {
  buildDrawingSheet,
  SheetText,
  sheetTextBaselineY,
} from '../lib/drawingSheet';
import { commandsToSvgD } from '../lib/geometry';
import { fmt1, fmt3, fmtCoord, PT_TO_MM } from '../lib/metrics';
import { getDieDisplayName } from '../lib/validation';

interface StagePreviewProps {
  dies: DieItem[];
  selectedId: string;
  onSelectDie: (id: string) => void;
  computedMap: Record<string, ComputedDie | null>;
  issues: ValidationIssue[];
  reference: ReferenceOverlay | null;
}

function SvgSheetText({ t, fill }: { t: SheetText; fill: string }) {
  const fsMm = t.fontSizePt * PT_TO_MM;
  const font = 'Myriad Pro, Arial, Helvetica, sans-serif';
  if (t.rotated90) {
    return (
      <text
        x={0}
        y={0.35 * fsMm}
        transform={`translate(${t.x} ${t.y}) rotate(-90)`}
        textAnchor="middle"
        fontFamily={font}
        fontSize={fsMm}
        fill={fill}
      >
        {t.text}
      </text>
    );
  }
  return (
    <text
      x={t.x}
      y={sheetTextBaselineY(t)}
      textAnchor={t.align === 'left' ? 'start' : 'middle'}
      fontFamily={font}
      fontSize={fsMm}
      fill={fill}
    >
      {t.text}
    </text>
  );
}

function dieTypeLabel(die: DieItem): string {
  if (die.tab === 'cylinder') return 'Cylinder';
  if (die.tab === 'flat') return 'Flat';
  return die.shape.charAt(0).toUpperCase() + die.shape.slice(1);
}

export function StagePreview({
  dies,
  selectedId,
  onSelectDie,
  computedMap,
  issues,
  reference,
}: StagePreviewProps) {
  const selectedDie = dies.find((d) => d.id === selectedId) ?? dies[0];
  const selectedComp = selectedDie ? computedMap[selectedDie.id] : null;
  const sheet = selectedDie && selectedComp ? buildDrawingSheet(selectedDie, selectedComp) : null;

  const black = '#231f20';
  const red = '#ff0000';

  return (
    <div className="flex-1 min-w-0 space-y-5">
      {/* Die selector pill tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {dies.map((d, idx) => {
          const active = d.id === selectedDie?.id;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelectDie(d.id)}
              className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#1b1c1e] dark:bg-[#f0f0ed] text-white dark:text-[#1b1c1e]'
                  : 'bg-[#f4f4f2] dark:bg-[#23252a] text-[#1b1c1e] dark:text-[#f0f0ed] border border-[#d9d9d5] dark:border-[#34373d] hover:bg-[#eaeae6] dark:hover:bg-[#2c2f36]'
              }`}
            >
              {getDieDisplayName(d, idx)}
            </button>
          );
        })}
      </div>

      {/* White paper drawing sheet */}
      <div className="rounded border border-[#d9d9d5] dark:border-[#2e3035] bg-[#f4f4f2] dark:bg-[#1a1c20] p-4 sm:p-6 flex flex-col items-center justify-center">
        {!sheet ? (
          <div className="w-full bg-white text-[#e0262b] text-sm font-medium py-16 px-4 text-center shadow-[0_2px_16px_rgba(0,0,0,0.08)] rounded-sm">
            Complete the inputs for this die to see its layout.
          </div>
        ) : (
          <>
            <div className="w-full flex justify-center">
              <div
                className="bg-white shadow-[0_2px_18px_rgba(0,0,0,0.10)] border border-[#e5e5e1] max-w-full overflow-hidden"
                style={{
                  width: '100%',
                  maxWidth: '720px',
                  aspectRatio: `${sheet.pageW} / ${sheet.pageH}`,
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox={`0 0 ${fmtCoord(sheet.pageW, 3)} ${fmtCoord(sheet.pageH, 3)}`}
                  className="w-full h-full block"
                >
                  {reference && reference.showUnderPreview && (
                    <image
                      href={reference.dataUrl}
                      x={0}
                      y={0}
                      width={reference.widthMm}
                      height={reference.heightMm}
                      opacity={reference.opacity}
                      preserveAspectRatio="none"
                    />
                  )}

                  <g id="Table">
                    {sheet.tableLines.map((l, i) => (
                      <line
                        key={`tl-${i}`}
                        x1={l.x1}
                        y1={l.y1}
                        x2={l.x2}
                        y2={l.y2}
                        stroke={black}
                        strokeWidth={l.strokePt * PT_TO_MM}
                        strokeLinecap="butt"
                      />
                    ))}
                    {sheet.tableTexts.map((t, i) => (
                      <SvgSheetText key={`tt-${i}`} t={t} fill={black} />
                    ))}
                  </g>

                  <g id="Direction">
                    <path
                      d={commandsToSvgD(sheet.directionLine)}
                      fill="none"
                      stroke={black}
                      strokeWidth={sheet.directionStrokePt * PT_TO_MM}
                      strokeMiterlimit={10}
                    />
                    <SvgSheetText t={sheet.directionText} fill={black} />
                  </g>

                  <g id="Dimensions">
                    {sheet.dimLines.map((l, i) => (
                      <line
                        key={`dl-${i}`}
                        x1={l.x1}
                        y1={l.y1}
                        x2={l.x2}
                        y2={l.y2}
                        stroke={black}
                        strokeWidth={l.strokePt * PT_TO_MM}
                        strokeLinecap="butt"
                      />
                    ))}
                    {sheet.dimArrowPaths.map((p, i) => (
                      <path key={`da-${i}`} d={commandsToSvgD(p)} fill={black} stroke="none" />
                    ))}
                    {sheet.dimTexts.map((t, i) => (
                      <SvgSheetText key={`dt-${i}`} t={t} fill={black} />
                    ))}
                  </g>

                  <g id="Die_Lines">
                    {sheet.diePaths.map((p, i) => (
                      <path
                        key={`die-${i}`}
                        d={commandsToSvgD(p)}
                        fill="none"
                        stroke={black}
                        strokeWidth={sheet.dieStrokePt * PT_TO_MM}
                      />
                    ))}
                  </g>

                  <g id="Key_Up">
                    <path
                      d={commandsToSvgD(sheet.keyUpPath)}
                      fill="none"
                      stroke={red}
                      strokeWidth={sheet.dieStrokePt * PT_TO_MM}
                    />
                  </g>
                </svg>
              </div>
            </div>

            <div className="w-full max-w-[720px] mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#55575b] dark:text-[#a0a3a8]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 h-0.5 bg-[#231f20] dark:bg-[#f0f0ed]" />
                  <span>Die / cut line 0.5 pt, 100 K</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 h-0.5 bg-[#e0262b]" />
                  <span>Key-up, 0/100/100/0</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 h-0.5 border-t border-dashed border-[#55575b] dark:border-[#a0a3a8]" />
                  <span>Dimensions, table, direction</span>
                </span>
              </div>
              <span className="tabular-nums">
                Page {fmt3(sheet.pageW)} × {fmt3(sheet.pageH)} mm
              </span>
            </div>
          </>
        )}
      </div>

      {/* Dimension & ups summary table */}
      <section className="rounded border border-[#d9d9d5] dark:border-[#2e3035] bg-white dark:bg-[#18191c] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#d9d9d5] dark:border-[#2e3035] bg-[#f4f4f2] dark:bg-[#1d1f23]">
          <h2 className="font-heading text-sm font-semibold text-[#1b1c1e] dark:text-[#f0f0ed]">
            Dimension &amp; ups summary
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#d9d9d5] dark:border-[#2e3035] text-[#55575b] dark:text-[#a0a3a8]">
                <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Die</th>
                <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Type</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">W × H mm</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Corner</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Cylinder</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Across × down</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Ups</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Gap across</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Gap around</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Die W × H mm</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d9d9d5] dark:divide-[#2e3035]">
              {dies.map((d, idx) => {
                const comp = computedMap[d.id];
                const name = getDieDisplayName(d, idx);
                const active = d.id === selectedDie?.id;
                return (
                  <tr
                    key={d.id}
                    onClick={() => onSelectDie(d.id)}
                    className={`cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#f4f4f2] dark:bg-[#23252a]'
                        : 'hover:bg-[#f9f9f7] dark:hover:bg-[#1d1f23]'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-medium text-[#1b1c1e] dark:text-[#f0f0ed] whitespace-nowrap">
                      {name}
                    </td>
                    <td className="py-2.5 px-3 text-[#55575b] dark:text-[#a0a3a8] whitespace-nowrap">
                      {dieTypeLabel(d)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {comp
                        ? d.tab === 'shape' && d.shape === 'circle'
                          ? `Ø ${comp.WDisplay}`
                          : `${comp.WDisplay} × ${comp.HDisplay}`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {comp
                        ? d.tab === 'shape' && d.cornerMode === 'cut'
                          ? `Cut ${comp.cornerDisplay}`
                          : comp.cornerDisplay
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {comp && comp.teeth !== null && comp.repeat !== null
                        ? `${comp.teeth}T · ${fmt3(comp.repeat)}`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {comp ? `${comp.across} × ${comp.down}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {comp ? comp.totalUps : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {comp ? comp.gapAcrossDisplay : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {comp ? comp.gapAroundDisplay : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {comp ? `${fmt3(comp.Wg)} × ${fmt3(comp.Hg)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {comp && comp.qty !== null ? comp.qty : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Validation report */}
      <section className="rounded border border-[#d9d9d5] dark:border-[#2e3035] bg-white dark:bg-[#18191c] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#d9d9d5] dark:border-[#2e3035] bg-[#f4f4f2] dark:bg-[#1d1f23]">
          <h2 className="font-heading text-sm font-semibold text-[#1b1c1e] dark:text-[#f0f0ed]">
            Validation report
          </h2>
        </div>
        <ul className="divide-y divide-[#d9d9d5] dark:divide-[#2e3035]">
          {issues.map((issue) => {
            if (issue.severity === 'error') {
              return (
                <li
                  key={issue.id}
                  className="px-4 py-2.5 text-sm border-l-4 border-l-[#e0262b] text-[#e0262b] flex items-start gap-2.5"
                >
                  <span aria-hidden="true" className="font-bold shrink-0">
                    ✕
                  </span>
                  <span>{issue.message}</span>
                </li>
              );
            }
            if (issue.severity === 'warning') {
              return (
                <li
                  key={issue.id}
                  className="px-4 py-2.5 text-sm border-l-4 border-l-[#9a5b00] text-[#9a5b00] dark:text-[#f0a830] flex items-start gap-2.5"
                >
                  <span aria-hidden="true" className="font-bold shrink-0">
                    ⚠
                  </span>
                  <span>{issue.message}</span>
                </li>
              );
            }
            return (
              <li
                key={issue.id}
                className="px-4 py-2.5 text-sm border-l-4 border-l-[#1d7a46] text-[#1d7a46] dark:text-[#3fb972] flex items-start gap-2.5"
              >
                <span aria-hidden="true" className="font-bold shrink-0">
                  ✔
                </span>
                <span>{issue.message}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

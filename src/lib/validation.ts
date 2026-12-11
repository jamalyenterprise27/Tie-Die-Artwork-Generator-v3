import {
  ComputedDie,
  DieItem,
  DieTab,
  ShopSettings,
  ValidationIssue,
} from '../types/die';
import { computeMaxCorner } from './geometry';
import { cleanUserNum, fmt3, parseCylindersList, parseStrictNum } from './metrics';

export function getDieDisplayName(die: DieItem, index: number): string {
  const trimmed = die.name.trim();
  return trimmed || `Die ${index + 1}`;
}

export interface TabValidationResult {
  issues: ValidationIssue[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  hasErrors: boolean;
  perDieHasError: Record<string, boolean>;
  computedMap: Record<string, ComputedDie | null>;
}

export function validateTabDies(
  tab: DieTab,
  dies: DieItem[],
  shop: ShopSettings
): TabValidationResult {
  const issues: ValidationIssue[] = [];
  const perDieHasError: Record<string, boolean> = {};
  const computedMap: Record<string, ComputedDie | null> = {};

  const markError = (dieId: string | undefined, msg: string) => {
    issues.push({
      id: `err-${issues.length}-${dieId ?? 'shop'}`,
      severity: 'error',
      dieId,
      message: msg,
    });
    if (dieId) perDieHasError[dieId] = true;
  };

  const markWarning = (dieId: string | undefined, msg: string) => {
    issues.push({
      id: `warn-${issues.length}-${dieId ?? 'shop'}`,
      severity: 'warning',
      dieId,
      message: msg,
    });
  };

  // Shop settings checks
  const pitch = parseStrictNum(shop.toothPitch);
  let pitchValid = false;
  if (pitch === null) {
    markError(undefined, 'Shop settings: Tooth pitch is missing — enter it, it is not assumed.');
  } else if (pitch <= 0) {
    markError(undefined, `Shop settings: Tooth pitch = ${cleanUserNum(shop.toothPitch)} is not valid.`);
  } else {
    pitchValid = true;
  }

  const maxWeb = parseStrictNum(shop.maxWeb);
  const sideTrim = parseStrictNum(shop.sideTrim);
  if (maxWeb === null) {
    markError(undefined, 'Shop settings: Max web is missing — enter it, it is not assumed.');
  } else if (maxWeb <= 0) {
    markError(undefined, `Shop settings: Max web = ${cleanUserNum(shop.maxWeb)} is not valid.`);
  }
  if (sideTrim === null) {
    markError(undefined, 'Shop settings: Side trim is missing — enter it, it is not assumed.');
  } else if (sideTrim < 0) {
    markError(undefined, `Shop settings: Side trim = ${cleanUserNum(shop.sideTrim)} is not valid.`);
  }

  const ownedCylinders = parseCylindersList(shop.cylindersText);

  // Duplicate name check
  const nameCounts = new Map<string, string[]>();
  dies.forEach((d) => {
    const trimmed = d.name.trim();
    if (trimmed) {
      const list = nameCounts.get(trimmed) ?? [];
      list.push(d.id);
      nameCounts.set(trimmed, list);
    }
  });
  nameCounts.forEach((ids, name) => {
    if (ids.length > 1) {
      ids.forEach((id) => {
        markError(id, `${name}: duplicate die name — each die must have a unique name.`);
      });
    }
  });

  // Per die checks
  dies.forEach((die, idx) => {
    perDieHasError[die.id] = perDieHasError[die.id] ?? false;
    computedMap[die.id] = null;
    const label = getDieDisplayName(die, idx);

    if (!die.name.trim()) {
      markError(die.id, `${label}: Name / article no. is missing — enter it, it is not assumed.`);
    }

    // Helper to validate a numeric field
    const checkNumField = (
      raw: string,
      fieldName: string,
      opts: { allowZero?: boolean; whole?: boolean; optional?: boolean } = {}
    ): number | null => {
      const trimmed = raw.trim();
      if (!trimmed) {
        if (opts.optional) return null;
        markError(die.id, `${label}: ${fieldName} is missing — enter it, it is not assumed.`);
        return null;
      }
      const val = parseStrictNum(trimmed);
      if (val === null) {
        markError(die.id, `${label}: ${fieldName} = ${trimmed} is not valid.`);
        return null;
      }
      if (val < 0 || (!opts.allowZero && val === 0)) {
        markError(die.id, `${label}: ${fieldName} = ${cleanUserNum(trimmed)} is not valid.`);
        return null;
      }
      if (opts.whole && !Number.isInteger(val)) {
        markError(die.id, `${label}: ${fieldName} = ${cleanUserNum(trimmed)} must be a whole number.`);
        return null;
      }
      return val;
    };

    const across = checkNumField(die.across, 'Across ups', { whole: true });
    const down = checkNumField(die.down, 'Down ups', { whole: true });
    const gapAcross = checkNumField(die.gapAcross, 'Gap across', { allowZero: true });
    const qty = checkNumField(die.qty, 'Qty', { whole: true, optional: true });

    if (die.tab === 'cylinder' || die.tab === 'flat') {
      const W = checkNumField(die.width, 'Width');
      const H = checkNumField(die.height, 'Height');
      const corner = checkNumField(die.corner, 'Corner', { allowZero: true });

      if (W !== null && H !== null && corner !== null) {
        const maxCorner = Math.min(W, H) / 2;
        if (corner > maxCorner + 1e-9) {
          markError(
            die.id,
            `${label}: corner radius ${cleanUserNum(die.corner)} mm is too big — max ${fmt3(maxCorner)} mm.`
          );
        }
      }

      if (die.tab === 'cylinder') {
        const teeth = checkNumField(die.teeth, 'Cylinder (T)', { whole: true });
        if (
          W !== null &&
          H !== null &&
          corner !== null &&
          across !== null &&
          down !== null &&
          teeth !== null &&
          gapAcross !== null &&
          pitchValid &&
          pitch !== null
        ) {
          const repeat = teeth * pitch;
          let gapAround = repeat / down - H;
          if (gapAround >= -1e-9 && gapAround < 0) {
            gapAround = 0;
          }
          const maxAround = Math.floor(repeat / H + 1e-9);

          if (gapAround < 0) {
            const shortMm = down * H - repeat;
            markError(
              die.id,
              `${label}: ${down} ups of ${cleanUserNum(die.height)} mm do not fit around ${teeth}T (repeat ${fmt3(repeat)} mm, short ${fmt3(shortMm)} mm). Max ${maxAround} around.`
            );
            return;
          }

          const Wg = across * W + (across - 1) * gapAcross;
          const Hg = down * H + (down - 1) * gapAround;
          const web =
            maxWeb !== null && sideTrim !== null && sideTrim >= 0
              ? Math.ceil((Wg + sideTrim) / 5) * 5
              : 0;

          computedMap[die.id] = {
            W,
            H,
            WDisplay: cleanUserNum(die.width),
            HDisplay: cleanUserNum(die.height),
            across,
            down,
            totalUps: across * down,
            gapAcross,
            gapAcrossDisplay: cleanUserNum(die.gapAcross),
            gapAround,
            gapAroundDisplay: fmt3(gapAround),
            Wg,
            Hg,
            repeat,
            teeth,
            cornerRadius: corner,
            cornerDisplay: cleanUserNum(die.corner),
            web,
            qty,
            maxAround,
          };

          // Warnings for Tab 1
          if (!ownedCylinders.includes(teeth)) {
            markWarning(
              die.id,
              `${label}: ${teeth}T is not in your magnetic cylinder list — confirm the cylinder.`
            );
          }
          if (gapAround === 0) {
            markWarning(die.id, `${label}: gap around is 0 mm — butt cut — confirm.`);
          }
          if (maxAround > down) {
            markWarning(
              die.id,
              `${label}: up to ${maxAround} ups of ${cleanUserNum(die.height)} mm would fit around ${teeth}T. Confirm ${down} down is intended.`
            );
          }
          if (maxWeb !== null && sideTrim !== null && sideTrim >= 0 && web > maxWeb) {
            markWarning(
              die.id,
              `${label}: web ${web} mm (die ${fmt3(Wg)} + ${cleanUserNum(shop.sideTrim)} trim) is over ${cleanUserNum(shop.maxWeb)} mm.`
            );
          }
        }
      } else {
        // Tab 2: Flat die
        const gapAround = checkNumField(die.gapAround, 'Gap around', { allowZero: true });
        if (
          W !== null &&
          H !== null &&
          corner !== null &&
          across !== null &&
          down !== null &&
          gapAcross !== null &&
          gapAround !== null
        ) {
          const Wg = across * W + (across - 1) * gapAcross;
          const Hg = down * H + (down - 1) * gapAround;
          const web =
            maxWeb !== null && sideTrim !== null && sideTrim >= 0
              ? Math.ceil((Wg + sideTrim) / 5) * 5
              : 0;

          computedMap[die.id] = {
            W,
            H,
            WDisplay: cleanUserNum(die.width),
            HDisplay: cleanUserNum(die.height),
            across,
            down,
            totalUps: across * down,
            gapAcross,
            gapAcrossDisplay: cleanUserNum(die.gapAcross),
            gapAround,
            gapAroundDisplay: cleanUserNum(die.gapAround),
            Wg,
            Hg,
            repeat: null,
            teeth: null,
            cornerRadius: corner,
            cornerDisplay: cleanUserNum(die.corner),
            web,
            qty,
            maxAround: null,
          };

          if (maxWeb !== null && sideTrim !== null && sideTrim >= 0 && web > maxWeb) {
            markWarning(
              die.id,
              `${label}: web ${web} mm (die ${fmt3(Wg)} + ${cleanUserNum(shop.sideTrim)} trim) is over ${cleanUserNum(shop.maxWeb)} mm.`
            );
          }
        }
      }
    } else if (die.tab === 'shape') {
      const gapAround = checkNumField(die.gapAround, 'Gap around', { allowZero: true });
      let W: number | null = null;
      let H: number | null = null;
      let WDisplay = '';
      let HDisplay = '';

      if (die.shape === 'circle') {
        const D = checkNumField(die.diameter, 'Diameter');
        if (D !== null) {
          W = D;
          H = D;
          WDisplay = cleanUserNum(die.diameter);
          HDisplay = cleanUserNum(die.diameter);
        }
      } else {
        W = checkNumField(die.width, 'Width');
        H = checkNumField(die.height, 'Height');
        WDisplay = cleanUserNum(die.width);
        HDisplay = cleanUserNum(die.height);
      }

      let cornerValid = false;
      let cornerVal = 0;

      if (die.shape === 'circle') {
        cornerValid = true;
      } else {
        if (die.cornerMode === '') {
          markError(die.id, `${label}: choose a corner — sharp, round or cut.`);
        } else if (die.cornerMode === 'sharp') {
          cornerValid = true;
          cornerVal = 0;
        } else {
          const fieldLabel = die.cornerMode === 'round' ? 'Corner radius' : 'Corner cut';
          const cVal = checkNumField(die.cornerValue, fieldLabel, { allowZero: false });
          if (cVal !== null) {
            cornerVal = cVal;
            cornerValid = true;
          }
        }
      }

      // Hexagon aspect check
      let geomValid = W !== null && H !== null;
      if (W !== null && H !== null && die.shape === 'hexagon') {
        const sqrt3 = Math.sqrt(3);
        if (die.hexagonOrientation === 'points_across' && W < H / sqrt3 - 1e-9) {
          markError(
            die.id,
            `${label}: hexagon with points across needs width ≥ ${fmt3(H / sqrt3)} mm (H / √3).`
          );
          geomValid = false;
        } else if (die.hexagonOrientation === 'points_around' && H < W / sqrt3 - 1e-9) {
          markError(
            die.id,
            `${label}: hexagon with points around needs height ≥ ${fmt3(W / sqrt3)} mm (W / √3).`
          );
          geomValid = false;
        }
      }

      // Corner max check for shapes
      if (
        geomValid &&
        W !== null &&
        H !== null &&
        die.shape !== 'circle' &&
        (die.cornerMode === 'round' || die.cornerMode === 'cut') &&
        cornerValid
      ) {
        const maxCornerRaw = computeMaxCorner(
          die.shape,
          W,
          H,
          die.cornerMode,
          die.triangleOrientation,
          die.hexagonOrientation
        );
        const maxCornerFloored = Math.floor(maxCornerRaw * 1000 + 1e-9) / 1000;
        if (cornerVal > maxCornerFloored + 1e-9) {
          const noun = die.cornerMode === 'round' ? 'radius' : 'cut';
          markError(
            die.id,
            `${label}: corner ${noun} ${cleanUserNum(die.cornerValue)} mm is too big for this ${die.shape} — max ${fmt3(maxCornerFloored)} mm.`
          );
          cornerValid = false;
        }
      }

      if (
        geomValid &&
        cornerValid &&
        W !== null &&
        H !== null &&
        across !== null &&
        down !== null &&
        gapAcross !== null &&
        gapAround !== null
      ) {
        const Wg = across * W + (across - 1) * gapAcross;
        const Hg = down * H + (down - 1) * gapAround;
        const web =
          maxWeb !== null && sideTrim !== null && sideTrim >= 0
            ? Math.ceil((Wg + sideTrim) / 5) * 5
            : 0;

        computedMap[die.id] = {
          W,
          H,
          WDisplay,
          HDisplay,
          across,
          down,
          totalUps: across * down,
          gapAcross,
          gapAcrossDisplay: cleanUserNum(die.gapAcross),
          gapAround,
          gapAroundDisplay: cleanUserNum(die.gapAround),
          Wg,
          Hg,
          repeat: null,
          teeth: null,
          cornerRadius: cornerVal,
          cornerDisplay:
            die.shape === 'circle'
              ? 'None'
              : die.cornerMode === 'sharp'
              ? 'Sharp'
              : cleanUserNum(die.cornerValue),
          web,
          qty,
          maxAround: null,
        };

        if (maxWeb !== null && sideTrim !== null && sideTrim >= 0 && web > maxWeb) {
          markWarning(
            die.id,
            `${label}: web ${web} mm (die ${fmt3(Wg)} + ${cleanUserNum(shop.sideTrim)} trim) is over ${cleanUserNum(shop.maxWeb)} mm.`
          );
        }
        if (gapAcross === 0 || gapAround === 0) {
          markWarning(
            die.id,
            `${label}: zero gap — shared cut edges are merged into one rule. Confirm common-line cutting.`
          );
        }
      }
    }
  });

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  if (errors.length === 0 && dies.length > 0) {
    const noun = dies.length === 1 ? '1 die' : `${dies.length} dies`;
    let checks = 'sizes, ups, gaps, corner radius checked — no overlaps.';
    if (tab === 'cylinder') {
      checks = 'sizes, ups, gaps, corner radius, fit on the cylinder checked — no overlaps.';
    } else if (tab === 'shape') {
      checks = 'sizes, ups, gaps, shape geometry, corners checked — no overlaps.';
    }
    issues.push({
      id: 'ok-summary',
      severity: 'ok',
      message: `${noun}: ${checks}`,
    });
  }

  return {
    issues,
    errors,
    warnings,
    hasErrors: errors.length > 0,
    perDieHasError,
    computedMap,
  };
}

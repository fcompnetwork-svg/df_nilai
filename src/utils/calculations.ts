import {
  AttendanceStatus,
  FormulaConfig,
  Student,
  StudentSumatifData,
  SumatifComponentScore,
} from '../types';

export function formatScore(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function averageNumbers(nums: (number | null | undefined)[]): number | null {
  const valid = nums.filter((n): n is number => typeof n === 'number' && !Number.isNaN(n));
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

export function calcSumatifNS(
  comp: SumatifComponentScore,
  includeSikap: boolean,
  formula: FormulaConfig
): number | null {
  if (!includeSikap || formula.paippMode === 'average') {
    const items = includeSikap
      ? [comp.tes, comp.nonTes, comp.sikap]
      : [comp.tes, comp.nonTes];
    return averageNumbers(items);
  }

  // Weighted mode for PAI-PP
  const parts: { val: number; weight: number }[] = [];
  if (typeof comp.tes === 'number') parts.push({ val: comp.tes, weight: formula.tesWeight });
  if (typeof comp.nonTes === 'number') parts.push({ val: comp.nonTes, weight: formula.nonTesWeight });
  if (typeof comp.sikap === 'number') parts.push({ val: comp.sikap, weight: formula.sikapWeight });

  if (parts.length === 0) return null;
  const totalWeight = parts.reduce((sum, p) => sum + p.weight, 0);
  if (totalWeight <= 0) return averageNumbers(parts.map((p) => p.val));
  return parts.reduce((sum, p) => sum + p.val * p.weight, 0) / totalWeight;
}

export function calcNilaiRapor(
  data: StudentSumatifData | undefined,
  includeSikap: boolean,
  formula: FormulaConfig
): number | null {
  if (!data) return null;
  const lmNsList = data.lms
    .map((lm) => calcSumatifNS(lm, includeSikap, formula))
    .filter((n): n is number => n !== null);
  const sasNs = calcSumatifNS(data.sas, includeSikap, formula);

  if (formula.raporMode === 'average') {
    const all = sasNs !== null ? [...lmNsList, sasNs] : lmNsList;
    return averageNumbers(all);
  }

  // Weighted mode (LM% + SAS%)
  const lmAvg = averageNumbers(lmNsList);
  if (lmAvg !== null && sasNs !== null) {
    const total = formula.lmWeight + formula.sasWeight;
    if (total <= 0) return (lmAvg + sasNs) / 2;
    return (lmAvg * formula.lmWeight + sasNs * formula.sasWeight) / total;
  }
  return lmAvg ?? sasNs ?? null;
}

export function calcAttendanceSummary(statuses: AttendanceStatus[] = []) {
  let H = 0;
  let S = 0;
  let I = 0;
  let A = 0;
  for (const st of statuses) {
    if (st === 'H') H++;
    else if (st === 'S') S++;
    else if (st === 'I') I++;
    else if (st === 'A') A++;
  }
  return { H, S, I, A };
}

export function calcFormatifColAvg(
  students: Student[],
  formatif: Record<string, (number | null)[]>,
  tpIdx: number
): number | null {
  const vals = students.map((s) => formatif[s.id]?.[tpIdx] ?? null);
  return averageNumbers(vals);
}


/*
 * C13: availability said as downtime. "99%" means little; "7 ساعات في الشهر" is something to decide with.
 * A request that fails is a minute the service was down, so the failing share of a 30-day month is the downtime.
 */
const MONTH_MIN = 30 * 24 * 60;

/** Minutes a month the service would be down if `success` (0..1) held all month. */
export const downtimeMinutes = (success: number): number => Math.max(0, Math.min(1, 1 - success)) * MONTH_MIN;

/** «أقل من دقيقة»، «45 دقيقة»، «7 ساعات»، «3 أيام»، «الشهر كله»: per month. */
export function fmtDowntime(success: number): string {
  const m = downtimeMinutes(success);
  if (m >= MONTH_MIN * 0.995) return 'الشهر كله';
  if (m < 1) return 'أقل من دقيقة';
  if (m < 120) return Math.round(m) + ' دقيقة';
  const h = m / 60;
  if (h < 48) return Math.round(h) + ' ساعة';
  return Math.round(h / 24) + ' يوم';
}

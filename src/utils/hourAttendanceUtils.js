import { HOURS } from './studentUtils.js';

export const createDefaultHours = (defaultStatus = 'Present') =>
  HOURS.map(() => defaultStatus);

/**
 * Applies the 8-hour cascading attendance rule for a single student:
 * - Previous hours (0 .. hourIndex - 1) remain unchanged.
 * - Selected hour (hourIndex) and all remaining hours (hourIndex .. 7)
 *   are set to newStatus (unless locked by OD/ML).
 */
export const applyHourCascade = (currentHours, hourIndex, newStatus) => {
  const base = Array.isArray(currentHours) && currentHours.length === HOURS.length
    ? currentHours
    : createDefaultHours('Present');

  if (hourIndex < 0 || hourIndex >= HOURS.length) {
    return [...base];
  }

  return base.map((status, idx) => {
    if (idx < hourIndex) return status;
    if (status === 'OD' || status === 'ML') return status;
    return newStatus;
  });
};

/**
 * Toggles the status at `hourIndex` (Present <-> Absent) and cascades
 * the new status to all remaining hours (hourIndex .. 7).
 * Returns { nextHours, oldStatus, newStatus, changed }.
 */
export const toggleHourWithCascade = (currentHours, hourIndex) => {
  const base = Array.isArray(currentHours) && currentHours.length === HOURS.length
    ? currentHours
    : createDefaultHours('Present');

  if (hourIndex < 0 || hourIndex >= HOURS.length) {
    return { nextHours: [...base], oldStatus: null, newStatus: null, changed: false };
  }

  const oldStatus = base[hourIndex];
  if (oldStatus === 'OD' || oldStatus === 'ML') {
    return { nextHours: [...base], oldStatus, newStatus: oldStatus, changed: false };
  }

  const newStatus = oldStatus === 'Present' ? 'Absent' : 'Present';
  const nextHours = applyHourCascade(base, hourIndex, newStatus);
  return { nextHours, oldStatus, newStatus, changed: true };
};

export const makeDetailedSessionId = (date, department, year, section, hour) => {
  const cleanHour = String(hour || 'Hour 1').replace(/\s+/g, '');
  const cleanDept = String(department || '').replace(/\s+/g, '_');
  const cleanYear = String(year || '').replace(/\s+/g, '_');
  const cleanSec = String(section || '').replace(/\s+/g, '_');
  return `det-${date}-${cleanDept}-${cleanYear}-${cleanSec}-${cleanHour}`;
};

/* Local-time day keys, used for streaks and "today's piece". */

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const yesterdayKey = () => dayKey(new Date(Date.now() - 864e5));

/** Days since 1970 in local time: changes at local midnight. */
export const dayNumber = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);

// Snow season: 1 December – 15 January (local time).
export function isSnowSeason(date = new Date()) {
  const month = date.getMonth(); // 0 = January
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 15);
}

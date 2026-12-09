'use strict';
/** Turn an Open-Meteo response into a small summary plus plain-language alerts. */
function weatherSummary(j) {
  const c = j.current || {}, d = j.daily || {};
  const days = (d.time || []).map((t, i) => ({ date: t, maxTemp: d.temperature_2m_max?.[i], rainChance: d.precipitation_probability_max?.[i] }));
  const alerts = [];
  const rain = Math.max(0, ...days.map((x) => x.rainChance || 0));
  if (rain >= 60) alerts.push('Rain is likely in the next 3 days: cover produce and plan transport around it.');
  if ((c.wind_speed_10m || 0) >= 40) alerts.push('Strong wind: be careful transporting loose or stacked produce.');
  if (Math.max(0, ...days.map((x) => x.maxTemp || 0)) >= 38) alerts.push('Very hot days ahead: move perishables like tomato early in the morning.');
  return { temperature: c.temperature_2m, humidity: c.relative_humidity_2m, wind: c.wind_speed_10m, time: c.time, days, alerts, source: 'Open-Meteo' };
}
module.exports = { weatherSummary };

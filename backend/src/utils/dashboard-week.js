const dayMs = 24 * 60 * 60 * 1000;
const istOffset = 330 * 60 * 1000;
const timezone = "Asia/Kolkata";

function dashboardWeek(now = new Date()) {
  const today = Math.floor((now.getTime() + istOffset) / dayMs) * dayMs;
  const first = today - 6 * dayMs;
  const dates = Array.from({ length: 7 }, (_, index) => new Date(first + index * dayMs).toISOString().slice(0, 10));
  return { from: new Date(first - istOffset), dates };
}

function dailyTotals(week, rows) {
  const values = new Map(rows.map(({ _id, value }) => [_id, value]));
  return week.dates.map((date) => ({ date, value: values.get(date) ?? 0 }));
}

function localDate(field) {
  return { $dateToString: { date: field, format: "%Y-%m-%d", timezone } };
}

module.exports = { dashboardWeek, dailyTotals, localDate };

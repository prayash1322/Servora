const shortDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const countFormat = new Intl.NumberFormat('en-IN')
const moneyFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const compactMoney = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 })
const exactMoney = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

export function DashboardChart({ label, series = [], money = false }) {
  if (!series.length) return <p className="sv-chart-empty">Activity data unavailable.</p>
  const peak = Math.max(1, ...series.map(({ value }) => value))
  const targetInterval = peak / 3
  const magnitude = 10 ** Math.floor(Math.log10(targetInterval))
  const step = [1, 2, 2.5, 5, 10].find((value) => value * magnitude >= targetInterval) ?? 10
  const interval = Math.max(1, Math.ceil(step * magnitude))
  const scale = interval * 3
  const tick = money ? compactMoney : countFormat
  const values = money ? exactMoney : countFormat
  const total = series.reduce((sum, { value }) => sum + value, 0)

  return (
    <figure className="sv-chart" aria-label={label} data-series={money ? 'money' : 'volume'}>
      <figcaption><strong>{(money ? moneyFormat : countFormat).format(total)}</strong><span>{label}</span></figcaption>
      <div className="sv-chart-body">
        <div className="sv-chart-axis" aria-hidden="true">
          {[scale, interval * 2, interval, 0].map((value) => <span key={value}>{tick.format(value)}</span>)}
        </div>
        <ol className="sv-chart-bars">
          {series.map(({ date, value }) => {
            const day = shortDay.format(new Date(date))
            const display = values.format(value)
            return (
              <li key={date} aria-label={`${day}: ${display}`} title={`${day}: ${display}`}>
                <div className="sv-chart-track">
                  <span className="sv-chart-bar" data-zero={value === 0 || undefined} style={{ '--bar-size': `${value / scale * 100}%` }} />
                </div>
                <span className="sv-chart-day" aria-hidden="true">{day}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <details className="sv-chart-details">
        <summary>Daily totals</summary>
        <dl>
          {series.map(({ date, value }) => (
            <div key={date}><dt>{shortDay.format(new Date(date))}</dt><dd>{values.format(value)}</dd></div>
          ))}
        </dl>
      </details>
    </figure>
  )
}

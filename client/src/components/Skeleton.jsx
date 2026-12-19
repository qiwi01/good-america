/**
 * Loading placeholders.
 *
 * Skeletons mirror the shape of what is coming (cards, stats, table rows) so a
 * slow request reads as "content loading" rather than an empty page, and they
 * stop the layout jumping when the data lands.
 */

export function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}

export function PageLoading({ label = 'Loading…' }) {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}

export function SkeletonLines({ lines = 3 }) {
  return (
    <div aria-hidden="true">
      <span className="skeleton sk-line lg" />
      {Array.from({ length: lines }).map((_, i) => (
        <span key={i} className="skeleton sk-line" style={{ width: `${88 - i * 9}%` }} />
      ))}
    </div>
  );
}

export function SkeletonStats({ count = 4 }) {
  return (
    <div className="sk-cards" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sk-card">
          <span className="skeleton sk-line sm" />
          <span className="skeleton sk-stat" style={{ marginTop: 12 }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 3 }) {
  return (
    <div className="sk-cards" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sk-card">
          <span className="skeleton sk-line sm" />
          <SkeletonLines lines={3} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6, cols = 5 }) {
  return (
    <div className="sk-table" aria-hidden="true">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="sk-row" style={{ '--sk-cols': `repeat(${cols}, 1fr)` }}>
          {Array.from({ length: cols }).map((__, c) => (
            <span key={c} className="skeleton" style={{ width: c === 0 ? '60%' : '85%' }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonBlock({ height = 200 }) {
  return <span className="skeleton sk-block" style={{ height }} aria-hidden="true" />;
}

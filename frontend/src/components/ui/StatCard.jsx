export default function StatCard({ label, value, meta, icon: Icon }) {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <span className="stat-label">{label}</span>
        {Icon && (
          <span className="stat-icon">
            <Icon size={17} />
          </span>
        )}
      </div>
      <div className="stat-value tabular-nums">{value}</div>
      {meta && <div className="stat-meta">{meta}</div>}
    </div>
  );
}

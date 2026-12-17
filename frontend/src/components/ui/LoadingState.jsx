export default function LoadingState({ message = 'Loading workspace data...' }) {
  return (
    <div className="card">
      <div className="empty-state">
        <p style={{ margin: 0, fontWeight: 500, color: 'var(--text-secondary)' }}>{message}</p>
      </div>
    </div>
  );
}

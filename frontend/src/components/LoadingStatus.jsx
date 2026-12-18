export default function LoadingStatus({ delayed = false }) {
  return (
    <div
      className={delayed ? "application-loading loading-delayed" : "application-loading"}
      role="status"
      aria-atomic="true"
    >
      <span className="loading-message">
        <span className="loading-spinner" aria-hidden="true" />
        Đang tải...
      </span>
    </div>
  );
}

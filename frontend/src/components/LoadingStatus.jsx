export default function LoadingStatus({ children = "Đang tải…", delayed = false }) {
  return (
    <div
      className={delayed ? "application-loading loading-delayed" : "application-loading"}
      role="status"
      aria-atomic="true"
    >
      <span className="loading-spinner" aria-hidden="true" />
      {children}
    </div>
  );
}

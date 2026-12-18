import { useEffect } from "react";
export function DetailDialog({ id, bodyId, children, maxWidth, onDismiss, view }) {
  const data = view.useValue();
  useEffect(() => {
    if (!data) return;
    function onKeyDown(event) {
      if (event.key === "Escape") onDismiss();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [data, onDismiss]);
  if (!data) return null;
  return (
    <div
      id={id}
      className="dxm on"
      role="dialog"
      aria-modal="true"
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <div id={bodyId} style={{ maxWidth }}>
        {children}
      </div>
    </div>
  );
}

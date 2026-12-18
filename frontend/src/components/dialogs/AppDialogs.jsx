import { lazy, Suspense, useLayoutEffect } from "react";
import { DetailDialog } from "./DetailDialog.jsx";
import { incidentDetailsView, incidentEditView, closeInc } from "../../runtime/incidents/details.js";
import { importErrorView, routeFixFormView, routeSync, retryRouteWrite } from "../../runtime/core/feedback.js";
import { closeImportError, closeRouteFix } from "../../runtime/handlers.js";
import { ImportErrorForm } from "../excel/ImportErrorForm.jsx";
import { IncidentDetails } from "./IncidentDetails.jsx";
import ExcelDialogs from "./ExcelDialogs.jsx";
import HandlingDialog from "./HandlingDialog.jsx";
const IncidentEditDialog = lazy(() => import("./IncidentEditDialog.jsx"));

const RouteFixForm = lazy(() =>
  import("../routes/RouteFixForm.jsx").then((m) => ({ default: m.RouteFixForm })),
);
function RouteSyncStatus() {
  const { pending, error, conflict } = routeSync.useValue();
  if (!pending) return null;
  return (
    <div className="fixed right-4 top-4 z-[5100] max-w-sm rounded-lg border bg-white p-3 text-sm shadow-lg"
      role={error ? "alert" : "status"}>
      {error ? (
        <>
          <strong className="text-red-700">Chưa đồng bộ {pending} thay đổi tuyến</strong>
          <p className="mt-1">{error}</p>
          <p className="mt-1">Các lần lưu tiếp theo đang chờ. Tải lại sẽ bỏ thay đổi chưa lưu.</p>
          <div className="mt-2 flex gap-2">
            {!conflict && <button className="btn green" onClick={retryRouteWrite}>Thử lại</button>}
            <button className="btn" onClick={() => window.location.reload()}>Tải lại trang</button>
          </div>
        </>
      ) : (
        <span className="flex items-center gap-2 text-slate-700">
          <span className="loading-spinner" aria-hidden="true" />
          Đang đồng bộ {pending} thay đổi tuyến…
        </span>
      )}
    </div>
  );
}

export default function AppDialogs({ role }) {
  const incident = incidentEditView.useValue();
  useLayoutEffect(() => () => incidentEditView.publish(null), []);
  return (
    <>
      <RouteSyncStatus />
      <ExcelDialogs />
      {role === "ADMIN" && incident && (
        <Suspense fallback={null}>
          <IncidentEditDialog key={incident.id} incident={incident} />
        </Suspense>
      )}
      {role === "ADMIN" && <HandlingDialog />}
      <DetailDialog
        view={incidentDetailsView}
        id="incModal"
        bodyId="incModalBody"
        onDismiss={closeInc}
      >
        <IncidentDetails />
      </DetailDialog>
      <DetailDialog
        view={importErrorView}
        id="importErrorModal"
        bodyId="importErrorBody"
        maxWidth={1000}
        onDismiss={closeImportError}
      >
        <ImportErrorForm />
      </DetailDialog>
      {role === "ADMIN" && (
        <DetailDialog
          id="routeFixModal"
          bodyId="routeFixBody"
          maxWidth={1100}
          view={routeFixFormView}
          onDismiss={closeRouteFix}
        >
          <Suspense fallback={null}>
            <RouteFixForm />
          </Suspense>
        </DetailDialog>
      )}
      <div
        id="toast"
        role="status"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg hidden z-[5000]"
      />
    </>
  );
}

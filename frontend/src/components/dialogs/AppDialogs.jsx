import { lazy, Suspense, useLayoutEffect } from "react";
import { DetailDialog } from "./DetailDialog.jsx";
import { incidentDetailsView, incidentEditView, closeInc } from "../../runtime/incidents/details.js";
import { importErrorView, routeFixFormView } from "../../runtime/core/feedback.js";
import { closeImportError, closeRouteFix } from "../../runtime/handlers.js";
import { ImportErrorForm } from "../excel/ImportErrorForm.jsx";
import { IncidentDetails } from "./IncidentDetails.jsx";
import ExcelDialogs from "./ExcelDialogs.jsx";
import HandlingDialog from "./HandlingDialog.jsx";
const IncidentEditDialog = lazy(() => import("./IncidentEditDialog.jsx"));

const RouteFixForm = lazy(() =>
  import("../routes/RouteFixForm.jsx").then((m) => ({ default: m.RouteFixForm })),
);
export default function AppDialogs({ role }) {
  const incident = incidentEditView.useValue();
  useLayoutEffect(() => () => incidentEditView.publish(null), []);
  return (
    <>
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

import { feedback } from "../../runtime/core/feedback.js";
import { IncidentImportResult } from "./IncidentImportResult.jsx";
import { RouteImportResult } from "./RouteImportResult.jsx";

export function Feedback({ id }) {
  const data = feedback[id].useValue();
  if (!data) return null;
  if (data.incidents) return <IncidentImportResult data={data.incidents} />;
  if (data.routes) return <RouteImportResult data={data.routes} />;
  return <span className={data.tone}>{data.text}</span>;
}

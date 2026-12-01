import TabSection from "./TabSection.jsx";
import markup from "./markup/incident-entry.html?raw";

export default function IncidentEntryPage() {
  return <TabSection id="tab-entry" markup={markup} />;
}

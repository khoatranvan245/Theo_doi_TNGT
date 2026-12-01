import TabSection from "./TabSection.jsx";
import markup from "./markup/incident-list.html?raw";

export default function IncidentListPage() {
  return <TabSection id="tab-list" markup={markup} />;
}

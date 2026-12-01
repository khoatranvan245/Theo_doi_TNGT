import TabSection from "./TabSection.jsx";
import markup from "./markup/reports.html?raw";

export default function ReportsPage() {
  return <TabSection id="tab-report" markup={markup} />;
}

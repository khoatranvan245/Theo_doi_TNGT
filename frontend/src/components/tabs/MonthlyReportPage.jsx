import TabSection from "./TabSection.jsx";
import markup from "./markup/monthly-report.html?raw";

export default function MonthlyReportPage() {
  return <TabSection id="tab-monthly" markup={markup} />;
}

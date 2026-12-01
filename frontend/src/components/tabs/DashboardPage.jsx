import TabSection from "./TabSection.jsx";
import markup from "./markup/dashboard.html?raw";

export default function DashboardPage() {
  return <TabSection id="tab-dash" markup={markup} />;
}

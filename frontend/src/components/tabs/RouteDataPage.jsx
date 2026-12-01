import TabSection from "./TabSection.jsx";
import markup from "./markup/route-data.html?raw";

export default function RouteDataPage() {
  return <TabSection id="tab-routes" markup={markup} />;
}

import TabSection from "./TabSection.jsx";
import markup from "./markup/map.html?raw";

export default function MapPage() {
  return <TabSection id="tab-map" markup={markup} />;
}

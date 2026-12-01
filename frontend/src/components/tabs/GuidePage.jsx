import TabSection from "./TabSection.jsx";
import markup from "./markup/guide.html?raw";

export default function GuidePage() {
  return <TabSection id="tab-guide" markup={markup} />;
}

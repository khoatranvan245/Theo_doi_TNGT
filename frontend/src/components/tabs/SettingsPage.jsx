import TabSection from "./TabSection.jsx";
import markup from "./markup/settings.html?raw";

export default function SettingsPage() {
  return <TabSection id="tab-settings" markup={markup} />;
}

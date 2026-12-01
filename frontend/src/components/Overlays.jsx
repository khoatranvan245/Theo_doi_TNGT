import markup from "./markup/overlays.html?raw";

export default function Overlays() {
  return <div className="raw-markup" dangerouslySetInnerHTML={{ __html: markup }} />;
}

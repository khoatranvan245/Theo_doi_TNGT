import markup from "./markup/global-filters.html?raw";

export default function GlobalFilters() {
  return <div className="raw-markup" dangerouslySetInnerHTML={{ __html: markup }} />;
}

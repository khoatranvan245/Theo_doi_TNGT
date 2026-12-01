import markup from "./markup/header.html?raw";

export default function Header() {
  return (
    <header
      className="bg-blue-900 text-white sticky top-0 z-[2000] shadow"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

export default function TabSection({ id, markup }) {
  return (
    <section
      id={id}
      className="tab"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}

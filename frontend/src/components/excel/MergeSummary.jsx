export const MergeBadge = ({ result: r }) => (
  <>
    {" "}
    <span className="badge" style={{ background: "#0f766e" }}>
      +{r.added.length} mới
    </span>
    <span className="badge" style={{ background: "#64748b" }}>
      {r.dup} trùng – giữ bản cũ
    </span>
    {r.conflicts.length ? (
      <>
        {" "}
        <span className="badge" style={{ background: "#ca8a04" }}>
          {r.conflicts.length} khác số liệu
        </span>
      </>
    ) : (
      ""
    )}
  </>
);
export const Conflicts = ({ result: r }) =>
  r && r.conflicts && r.conflicts.length ? (
    <details className="mt-1">
      <summary className="cursor-pointer text-xs text-amber-800 font-semibold">
        {r.conflicts.length} vụ trùng nhưng khác số người chết / bị thương – bấm để xem
      </summary>
      <table className="t mt-1">
        <tbody>
          <tr>
            <th>Thời gian</th>
            <th>Tuyến – lý trình</th>
            <th>Số liệu đã có</th>
            <th>Số liệu trong file</th>
            <th>Xử lý</th>
          </tr>
          {r.conflicts.slice(0, 60).map((c, index) => (
            <tr key={index}>
              <td>{c.when}</td>
              <td>{c.where}</td>
              <td>{c.old}</td>
              <td>{c.nw}</td>
              <td>{c.act}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  ) : (
    ""
  );

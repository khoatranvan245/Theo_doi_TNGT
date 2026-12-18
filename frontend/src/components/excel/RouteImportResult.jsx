export function RouteImportResult({ data }) {
  const { rpt, office, noName, totRows, how, nD, nB, nProj, nc, rg } = data;
  const sum = rpt.map((r, index) => (
    <div key={index}>
      {r.into ? (
        <>
          Sheet “{r.sheet}” gộp vào “{r.into}”: thêm mới <b>{r.added}</b> dòng, trùng <b>{r.dup}</b>{" "}
          dòng (giữ bản cũ{r.filled ? `, bổ sung ô còn trống cho ${r.filled} dòng` : ""})
          {r.newCols ? `, thêm ${r.newCols} cột mới` : ""}
        </>
      ) : (
        <span>
          Sheet “{r.sheet}”: thêm mới {r.rows} dòng (sheet mới)
        </span>
      )}
      {r.mapping && <ColumnSummary {...r.mapping} />}
    </div>
  ));
  return (
    <>
      <div className={noName ? "text-amber-800" : "text-green-700"}>
        <b>
          Đã nạp {rpt.length} sheet · {totRows} dòng số liệu tuyến cho Văn phòng{" "}
          {office || "(không gán)"}
        </b>
        {how}
        <br />
        {sum}
        <br />
        Đã đồng bộ vào Danh mục tuyến: thêm <b>{rg.n}</b> đoạn mới
        {rg.fl ? `, bổ sung thông tin cho ${rg.fl} đoạn` : ""}
        {rg.conf.length ? (
          <>
            , <b>{rg.conf.length}</b> đoạn khác hình thức quản lý so với bản cũ (giữ bản cũ)
          </>
        ) : (
          ""
        )}
        ; hiện Văn phòng {office || "—"} có <b>{nD}</b> đoạn quản lý trực tiếp và <b>{nB}</b> đoạn
        BOT / DNDA ({nProj} đơn vị)
        {nc ? (
          <>
            ; bổ sung tọa độ cho <b>{nc}</b> vụ TNGT
          </>
        ) : (
          ""
        )}
        . Đã lưu dữ liệu và làm mới bộ lọc, danh sách tuyến, bản đồ, Tổng quan, báo cáo.
      </div>
      {rg.conf.length ? (
        <details className="mt-1">
          <summary className="cursor-pointer text-xs text-amber-800 font-semibold">
            Các đoạn khác hình thức quản lý so với bản cũ (bấm để xem)
          </summary>
          <table className="t mt-1">
            <tbody>
              <tr>
                <th>Tuyến</th>
                <th>Văn phòng</th>
                <th>Lý trình</th>
                <th>Đang lưu</th>
                <th>Trong file</th>
              </tr>
              {rg.conf.slice(0, 60).map((c, index) => (
                <tr key={index}>
                  <td>{c.route}</td>
                  <td>{c.office}</td>
                  <td>{c.km}</td>
                  <td>{c.old}</td>
                  <td>{c.nw}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-slate-500">
            Muốn đổi, sửa trực tiếp ở Cài đặt › Danh mục tuyến.
          </p>
        </details>
      ) : (
        ""
      )}
    </>
  );
}
function ColumnSummary({ ok, miss }) {
  return;
  <>
    <div className="text-xs text-slate-600 mt-1">
      Đã tự nhận cột: {ok.join("; ") || "(chưa nhận được cột nào)"}.
    </div>
    {miss.length ? (
      <div className="text-xs text-red-700">
        Chưa nhận được cột: {miss.join(", ")} – hãy chọn thủ công ở bảng bên dưới (mục “Ánh xạ cột”)
        rồi phần mềm sẽ tự cập nhật.
      </div>
    ) : (
      ""
    )}
  </>;
}

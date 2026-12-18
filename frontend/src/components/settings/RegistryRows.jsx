import { useState } from "react";
import { MG_B, MG_D, OFFICES, normMg } from "../../runtime/core/constants.js";
import {
  registryRowsView,
  setReg,
  delReg,
  openRegEdit,
  dupReg,
  nv,
} from "../../runtime/routes/registry.js";

function RegistryInput({ index, field, value, ...props }) {
  const [draft, setDraft] = useState(null);
  function save(event) {
    const input = event.currentTarget.value;
    setDraft(null);
    if (input !== String(value ?? ""))
      setReg(index, field, props.type === "number" ? nv(input) : input.trim());
  }
  return (
    <input
      {...props}
      className="inp"
      value={draft ?? value ?? ""}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
    />
  );
}
export function RegistryCount() {
  const data = registryRowsView.useValue();
  return (
    <span id="regCount" className="text-xs text-slate-500">
      {data && `Hiển thị ${data.rows.length}/${data.total} dòng`}
    </span>
  );
}
export function RegistryRows() {
  const data = registryRowsView.useValue();
  if (!data) return null;
  const { rows } = data;
  return (
    <tbody>
      <>
        <tr>
          <th>#</th>
          <th>Tuyến</th>
          <th>Văn phòng</th>
          <th>Hình thức quản lý</th>
          <th>Dự án / Nhà đầu tư</th>
          <th>Km từ</th>
          <th>Km đến</th>
          <th>Dài (km)</th>
          <th>Tên đoạn</th>
          <th></th>
        </tr>
        {rows.length ? (
          rows.map(({ index: i, record: r }) => {
            return (
              <tr key={i} style={{ background: r.edited ? "#fffbeb" : undefined }}>
                <td>{i + 1}</td>
                <td>
                  <RegistryInput
                    list="routeList"
                    style={{ minWidth: "230px" }}
                    index={i}
                    field="route"
                    value={r.route}
                  />
                </td>
                <td>
                  <select
                    value={r.office}
                    className="inp"
                    onChange={(event) => setReg(i, "office", event.currentTarget.value)}
                  >
                    {OFFICES.map((o, index) => (
                      <option key={index}>{o}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <select
                    value={normMg(r.mgmt)}
                    className="inp"
                    onChange={(event) => setReg(i, "mgmt", event.currentTarget.value)}
                  >
                    <option>{MG_D}</option>
                    <option>{MG_B}</option>
                  </select>
                </td>
                <td>
                  <RegistryInput
                    style={{ minWidth: "200px" }}
                    index={i}
                    field="project"
                    value={r.project}
                  />
                </td>
                <td>
                  <RegistryInput
                    type="number"
                    step="any"
                    style={{ width: "90px" }}
                    index={i}
                    field="kmFrom"
                    value={r.kmFrom}
                  />
                </td>
                <td>
                  <RegistryInput
                    type="number"
                    step="any"
                    style={{ width: "90px" }}
                    index={i}
                    field="kmTo"
                    value={r.kmTo}
                  />
                </td>
                <td>
                  <RegistryInput
                    type="number"
                    step="any"
                    style={{ width: "80px" }}
                    index={i}
                    field="len"
                    value={r.len}
                  />
                </td>
                <td className="text-xs text-slate-500" style={{ minWidth: "170px" }}>
                  {r.label || ""}
                  {r.main === false ? (
                    <>
                      {" "}
                      <span className="badge" style={{ background: "#64748b" }}>
                        nhánh/nút giao
                      </span>
                    </>
                  ) : (
                    ""
                  )}
                </td>
                <td className="whitespace-nowrap">
                  <button
                    className="text-blue-700 underline font-semibold"
                    onClick={() => openRegEdit(i)}
                  >
                    Sửa
                  </button>
                  <button className="text-slate-600 underline" onClick={() => dupReg(i)}>
                    Nhân bản
                  </button>
                  <button className="text-red-700 underline" onClick={() => delReg(i)}>
                    Xóa
                  </button>
                </td>
              </tr>
            );
          })
        ) : (
          <tr>
            <td colSpan="10" className="text-center text-slate-400 p-3">
              Không có dòng nào. Bấm “+ Thêm tuyến” hoặc “Lấy từ file Excel tuyến”.
            </td>
          </tr>
        )}
      </>
    </tbody>
  );
}

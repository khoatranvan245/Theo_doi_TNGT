import { S } from "../runtime/core/state.js";
import { setDupPolicy } from "../runtime/excel/mergeIncidents.js";
export default function DuplicatePolicyField({ id }) {
  return (
    <label id={id} className="text-xs flex items-center gap-1">
      Khi trùng vụ nhưng khác số chết / thương:
      <select
        className="inp dupSel"
        style={{ width: "auto" }}
        defaultValue={S.settings.dupPolicy}
        onChange={(e) => setDupPolicy(e.target.value)}
      >
        <option value="keep">giữ số liệu cũ</option>
        <option value="update">cập nhật theo file mới</option>
      </select>
    </label>
  );
}

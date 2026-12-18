import { importErrorView } from "../../runtime/core/feedback.js";
import { saveImportError, closeImportError } from "../../runtime/handlers.js";

export function ImportErrorForm() {
  const error = importErrorView.useValue();
  if (!error) return null;
  const rawRow = error.rawRow || [],
    headers = error.headers || [],
    count = Math.max(rawRow.length, headers.length),
    fields = Array.from({ length: count }, (_, c) => {
      const value = String(rawRow[c] ?? ""),
        label = headers[c] || `Cột ${c + 1}`,
        control =
          value.length > 100 || value.includes("\n") ? (
            <textarea className="inp" id={`ir_${c}`} rows="2" defaultValue={value} />
          ) : (
            <input className="inp" id={`ir_${c}`} defaultValue={value} />
          );
      return (
        <div key={c}>
          <span className="lbl">{label}</span>
          {control}
        </div>
      );
    });
  return (
    <div className="bg-white rounded-xl shadow-xl w-full p-4 mt-6">
      <div className="flex justify-between items-start gap-2 mb-2">
        <h3 className="font-bold">Xem / sửa dòng Excel bị lỗi</h3>
        <button className="btn gray" onClick={() => closeImportError()}>
          Đóng
        </button>
      </div>
      <p className="text-sm text-slate-600 mb-2">
        Sheet “{error.sheet}”, dòng {error.row}. Chỉnh các ô bên dưới rồi bấm “Kiểm tra và nhập
        dòng”. Thao tác chỉ sửa dữ liệu đang đọc trong trình duyệt, không thay đổi file gốc.
      </p>
      <p className="text-sm text-red-700 mb-2">{error.msg}</p>
      <div id="importErrorValidation" className="text-sm text-red-700 mb-2"></div>
      <div className="grid md:grid-cols-2 gap-2 max-h-[60vh] overflow-auto">
        {fields.length ? (
          fields
        ) : (
          <p className="text-sm text-slate-500">Dòng này không có ô dữ liệu để sửa.</p>
        )}
      </div>
      <div className="flex gap-2 mt-3">
        <button className="btn green" onClick={() => saveImportError()}>
          Kiểm tra và nhập dòng
        </button>
        <button className="btn gray" onClick={() => closeImportError()}>
          Hủy
        </button>
      </div>
    </div>
  );
}

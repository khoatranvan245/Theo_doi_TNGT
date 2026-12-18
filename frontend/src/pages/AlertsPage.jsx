import { AlertRows } from "../components/charts/ComparisonTables.jsx";
export default function AlertsPage() {
  return (
    <section id="tab-alert" className="tab">
      <div className="card">
        <h2 className="font-bold">
          Cảnh báo tự động – đoạn đường có TNGT gia tăng đột biến trong 30 ngày qua
        </h2>
        <p className="text-xs text-slate-500 mb-2">
          So sánh 30 ngày gần nhất với 30 ngày liền trước trên từng đoạn 1 km. Kèm gợi ý giải pháp
          ATGT sơ bộ.
        </p>
        <div className="scroll">
          <table className="t" id="alertTable">
            <AlertRows />
          </table>
        </div>
      </div>
    </section>
  );
}

export { renderAlerts as render } from "../runtime/comparison.js";

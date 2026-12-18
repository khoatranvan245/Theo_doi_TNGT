import { ChartCanvas } from "../components/charts/ChartCanvas.jsx";
import { ComparisonRows } from "../components/charts/ComparisonTables.jsx";
import { $ } from "../runtime/core/format.js";
import { comparisonRowsView, renderCompare } from "../runtime/comparison.js";

export default function PeriodComparisonPage() {
  const data = comparisonRowsView.useValue();
  const now = new Date();
  function changePeriod(event) {
    const type = event.target.value;
    const month = now.getMonth() + 1;
    $("cN").value = type === "month" ? month : type === "quarter" ? Math.ceil(month / 3) : 1;
    $("cN").max = type === "month" ? 12 : 4;
    renderCompare();
  }
  return (
    <section id="tab-compare" className="tab">
      <div className="card">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
          <div>
            <span className="lbl">Kỳ so sánh</span>
            <select id="cType" onChange={changePeriod} className="inp">
              <option value="month">Tháng</option>
              <option value="quarter">Quý</option>
              <option value="year">Năm</option>
            </select>
          </div>
          <div>
            <span className="lbl">Năm</span>
            <input type="number" id="cYear" defaultValue={now.getFullYear()} className="inp" />
          </div>
          <div>
            <span className="lbl" id="cNLbl">
              Tháng
            </span>
            <input
              type="number"
              id="cN"
              defaultValue={now.getMonth() + 1}
              className="inp"
              min="1"
              max="12"
            />
          </div>
          <div>
            <button className="btn" onClick={() => renderCompare()}>
              Cập nhật
            </button>
          </div>
        </div>
        <div className="overflow-x-auto mt-3">
          <table className="t" id="cmpTable">
            <ComparisonRows />
          </table>
        </div>
        <div className="grid md:grid-cols-2 gap-4 mt-4">
          <div>
            <h3 className="font-bold text-sm mb-1">So sánh với cùng kỳ năm trước</h3>
            <ChartCanvas id="cmpBar" config={data?.cmpBar} height="200" />
          </div>
          <div>
            <h3 className="font-bold text-sm mb-1">Nguyên nhân TNGT trong kỳ</h3>
            <ChartCanvas id="cmpPie" config={data?.cmpPie} height="200" />
          </div>
        </div>
      </div>
    </section>
  );
}

export { renderCompare as render };

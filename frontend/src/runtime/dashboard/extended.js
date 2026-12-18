import { createView } from "../core/view.js";
import { DXC, DXF, DXS, applyDF, autoGran, dashSpan, dxRows, dxTimeRows } from "./charts.js";
import { drawBar, drawCombo, drawLine, drawPie, dxPrevYear } from "./chartView.js";
import { filtered } from "../analytics/filters.js";
import { dxChips, dxCurQuick } from "./controls.js";
import { renderDrill } from "./drill.js";

export const chartPanelView = createView();

function renderDashX() {
  const full = filtered(),
    span = dashSpan(full),
    g = DXS.gran === "auto" ? autoGran(span) : DXS.gran;
  if (DXF.bucket && DXF.bucket.gran !== g) DXF.bucket = null;
  DXC.barRows = dxRows(applyDF(full, DXS.barDim), DXS.barDim, 12);
  DXC.pieRows = dxRows(applyDF(full, DXS.pieDim), DXS.pieDim, 8);
  const lt = applyDF(full, "bucket");
  DXC.timeRows = dxTimeRows(lt, g, span);
  const dxBar = drawBar(DXC.barRows, DXS.barDim);
  const dxPie = drawPie(DXC.pieRows, DXS.pieDim);
  const dxLine = drawLine(
    DXC.timeRows,
    g,
    dxPrevYear(DXC.timeRows, g, applyDF(filtered({ noDate: true }), "bucket")),
  );
  const dxCombo = drawCombo(DXC.timeRows, g);
  chartPanelView.publish({
    dxBar,
    dxPie,
    dxLine,
    dxCombo,
    options: { ...DXS },
    quick: dxCurQuick(),
    chips: dxChips(),

    barRows: DXC.barRows,
    pieRows: DXC.pieRows,
  });
  renderDrill(applyDF(full));
}

export { renderDashX };

import { useChart } from "../../runtime/core/charts.js";

export function ChartCanvas({ config, ...props }) {
  const canvas = useChart(config);
  return <canvas ref={canvas} {...props} />;
}

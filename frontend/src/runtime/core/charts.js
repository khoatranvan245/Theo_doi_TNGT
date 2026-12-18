import { useEffect, useRef } from "react";
export function useChart(config) {
  const canvas = useRef(null);
  useEffect(() => {
    if (!config || !window.Chart) return;
    const chart = new window.Chart(canvas.current, config);
    return () => chart.destroy();
  }, [config]);
  return canvas;
}

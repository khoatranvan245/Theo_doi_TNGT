const cdn = "https://cdnjs.cloudflare.com/ajax/libs";
const libraries = {
  map: [
    `${cdn}/leaflet/1.9.4/leaflet.min.css`,
    `${cdn}/leaflet/1.9.4/leaflet.min.js`,
  ],
  charts: [`${cdn}/Chart.js/4.4.1/chart.umd.min.js`],
  excel: [`${cdn}/xlsx/0.18.5/xlsx.full.min.js`],
};

export function createAssetLoader() {
  const requests = new Map();
  const elements = new Set();

  function load(url) {
    if (requests.has(url)) return requests.get(url);
    const css = url.endsWith(".css");
    const element = document.createElement(css ? "link" : "script");
    if (css) {
      element.rel = "stylesheet";
      element.href = url;
    } else {
      element.src = url;
    }
    element.dataset.applicationAsset = "true";
    const request = new Promise((resolve, reject) => {
      element.onload = () => resolve();
      element.onerror = () => {
        requests.delete(url);
        elements.delete(element);
        element.remove();
        reject(new Error(`Không tải được ${url}. Vui lòng thử lại.`));
      };
    });
    requests.set(url, request);
    elements.add(element);
    document.head.appendChild(element);
    return request;
  }

  return {
    loadLibrary: name => Promise.all(libraries[name].map(load)),
    dispose() {
      for (const element of elements) element.remove();
      elements.clear();
      requests.clear();
    },
  };
}

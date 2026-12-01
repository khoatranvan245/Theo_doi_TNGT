const config = {
  segLen: 1,
  months: 12,
  bdDeathCases: 2,
  bdTotal: 3,
  bdTotalDeath: 1,
  bdInjOnly: 4,
  ptCollision: 5,
  ptDeath: 1,
  ptInjMin: 1,
  ptInfra: 1,
};

function summarize(route, items) {
  const isTngt = (incident) => incident.deaths > 0 || incident.injured > 0;
  const tngt = items.filter(isTngt).length;
  const deathCases = items.filter((incident) => incident.deaths > 0).length;
  const injuredOnly = items.filter(
    (incident) => incident.deaths === 0 && incident.injured > 0,
  ).length;
  const collisions = items.filter((incident) => !isTngt(incident)).length;
  const deaths = items.reduce((sum, incident) => sum + incident.deaths, 0);
  const injured = items.reduce((sum, incident) => sum + incident.injured, 0);
  const defect = items.some(
    (incident) =>
      incident.infraCause === "yes" ||
      (incident.atgt && incident.atgt !== "Đầy đủ") ||
      incident.roadCondition === "Hư hỏng",
  );
  let type = "";
  if (
    deathCases >= config.bdDeathCases ||
    (tngt >= config.bdTotal && deathCases >= config.bdTotalDeath) ||
    (tngt >= config.bdInjOnly && deathCases === 0)
  ) {
    type = "Điểm hay xảy ra TNGT";
  } else if (
    collisions >= config.ptCollision ||
    deathCases >= config.ptDeath ||
    (config.ptInjMin > 0 &&
      injuredOnly >= config.ptInjMin &&
      injuredOnly < config.bdInjOnly) ||
    (config.ptInfra && defect)
  ) {
    type = "Điểm tiềm ẩn";
  }
  const score =
    deaths * 5 + injured * 2 + tngt * 3 + collisions + (type === "Điểm hay xảy ra TNGT" ? 5 : 0);
  const kmValues = items.map((incident) => incident.km + incident.m / 1000);
  return {
    route,
    type,
    cases: items.length,
    tn: tngt,
    deathCases,
    collisions,
    deaths,
    injured,
    score,
    kmFrom: Math.min(...kmValues),
    kmTo: Math.max(...kmValues),
    alert: score >= 25 ? "Rất cao" : score >= 14 ? "Cao" : "Trung bình",
    ids: items.map((incident) => incident.id),
    office: items[0].office,
  };
}

export function classifyBlackspots(list) {
  const now = new Date();
  const from = new Date(now);
  from.setMonth(from.getMonth() - config.months);
  const byRoute = new Map();
  for (const incident of list) {
    const date = new Date(incident.datetime);
    if (
      incident.infraCause === "no" ||
      Number.isNaN(date.getTime()) ||
      date < from ||
      date > now
    ) {
      continue;
    }
    const incidents = byRoute.get(incident.route) ?? [];
    incidents.push(incident);
    byRoute.set(incident.route, incidents);
  }

  const results = [];
  const used = new Set();
  for (const [route, incidents] of byRoute) {
    incidents.sort(
      (a, b) => a.km + a.m / 1000 - (b.km + b.m / 1000),
    );
    const candidates = incidents
      .map((incident) => {
        const start = incident.km + incident.m / 1000;
        const items = incidents.filter((other) => {
          const km = other.km + other.m / 1000;
          return km >= start && km <= start + config.segLen + 1e-9;
        });
        return summarize(route, items);
      })
      .filter((candidate) => candidate.type)
      .sort((a, b) => b.score - a.score);
    for (const candidate of candidates) {
      if (candidate.ids.some((id) => used.has(id))) continue;
      candidate.ids.forEach((id) => used.add(id));
      results.push(candidate);
    }
  }
  return results.sort((a, b) => b.score - a.score);
}

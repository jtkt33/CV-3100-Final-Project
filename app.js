const trafficForm = document.querySelector("#traffic-form");
const trafficResult = document.querySelector("#traffic-result");
const trafficUnits = document.querySelector("#traffic-units");
const queueForm = document.querySelector("#queue-form");
const queueResult = document.querySelector("#queue-result");
const queueUnits = document.querySelector("#queue-units");
const intervalRows = document.querySelector("#interval-rows");
const signalForm = document.querySelector("#signal-form");
const signalResult = document.querySelector("#signal-result");
const signalMovements = document.querySelector("#signal-movements");
const pedestrianForm = document.querySelector("#pedestrian-form");
const pedestrianResult = document.querySelector("#pedestrian-result");
let currentTrafficUnits = trafficUnits.value;
let currentQueueUnits = queueUnits.value;

const signalMovementNames = ["Northbound", "Southbound", "Eastbound", "Westbound"]
  .flatMap((approach) => ["Left", "Through", "Right"].map((turn) => `${approach} ${turn}`));

const trafficMeta = {
  u: { label: "Speed", symbol: "u" },
  uf: { label: "Free-flow speed", symbol: "u<sub>f</sub>" },
  q: { label: "Flow", symbol: "q" },
  k: { label: "Density", symbol: "k" },
  kj: { label: "Jam density", symbol: "k<sub>j</sub>" },
  kc: { label: "Critical density", symbol: "k<sub>c</sub>" },
  uc: { label: "Critical speed", symbol: "u<sub>c</sub>" },
  qmax: { label: "Road capacity", symbol: "q<sub>max</sub>" }
};

const trafficTabs = document.querySelectorAll(".module-tab");
trafficTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    trafficTabs.forEach((item) => {
      const active = item === tab;
      item.classList.toggle("active", active);
      item.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".calculator-panel").forEach((panel) => {
      panel.classList.toggle("hidden", panel.id !== tab.dataset.panel);
    });
  });
});

function convertInput(input, factor, interval = 1) {
  if (input.value !== "") {
    const converted = Number(input.value) * factor;
    input.value = String(Math.round(converted / interval) * interval);
  }
}

document.querySelectorAll("[data-speed-input]").forEach((input) => {
  const error = document.createElement("small");
  error.className = "speed-error";
  error.setAttribute("role", "alert");
  error.hidden = true;
  input.closest(".field").append(error);
  input.setAttribute("aria-describedby", error.id = `speed-error-${input.name || input.id}`);

  const setError = (message) => {
    error.textContent = message;
    error.hidden = !message;
    input.setAttribute("aria-invalid", String(Boolean(message)));
    input.closest(".field").classList.toggle("is-invalid", Boolean(message));
    input.setCustomValidity(message);
  };

  input.dataset.lastValid = input.value;
  input.addEventListener("beforeinput", (event) => {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const nextValue = `${input.value.slice(0, start)}${event.data ?? ""}${input.value.slice(end)}`;
    if (nextValue === "" || !Number.isFinite(Number(nextValue))) return;
    const maximum = input.max === "160" ? 160 : 100;
    if (Number(nextValue) > maximum) {
      event.preventDefault();
      setError(`Speed cannot exceed ${maximum} ${input.max === "160" ? "km/h" : "mph"}.`);
    }
  });
  input.addEventListener("input", () => {
    if (input.value === "") {
      input.dataset.lastValid = "";
      setError("");
      return;
    }
    const value = Number(input.value);
    const maximum = input.max === "160" ? 160 : 100;
    const unit = input.max === "160" ? "km/h" : "mph";
    if (Number.isFinite(value) && value > maximum) {
      input.value = input.dataset.lastValid;
      setError(`Speed cannot exceed ${maximum} ${unit}.`);
      return;
    }
    if (Number.isFinite(value)) input.dataset.lastValid = input.value;
    setError("");
  });
  input.addEventListener("change", () => {
    if (input.value !== "" && Number.isFinite(Number(input.value))) {
      input.value = String(Math.round(Number(input.value) / 5) * 5);
      input.dataset.lastValid = input.value;
    }
  });
});

trafficUnits.addEventListener("change", () => {
  const metric = trafficUnits.value === "metric";
  const factor = currentTrafficUnits === "us" ? 1.609344 : 1 / 1.609344;
  for (const name of ["u", "uf", "uc"]) {
    const input = trafficForm.elements.namedItem(name);
    convertInput(input, factor, 5);
    input.max = metric ? "160" : "100";
  }
  for (const name of ["k", "kj"]) {
    const input = trafficForm.elements.namedItem(name);
    convertInput(input, 1 / factor);
  }
  for (const name of ["kc"]) {
    const input = trafficForm.elements.namedItem(name);
    convertInput(input, 1 / factor);
  }
  currentTrafficUnits = trafficUnits.value;
  document.querySelectorAll(".speed-unit").forEach((element) => { element.textContent = metric ? "km/h" : "mph"; });
  document.querySelectorAll(".density-unit").forEach((element) => { element.textContent = metric ? "veh/km" : "veh/mi"; });
  trafficResult.innerHTML = "";
});

function isClose(a, b) {
  return Math.abs(a - b) <= 1e-8 * Math.max(1, Math.abs(a), Math.abs(b));
}

function parseTrafficInputs() {
  const data = new FormData(trafficForm);
  const values = {};
  for (const key of ["u", "uf", "q", "k", "kj", "uc", "kc", "qmax"]) {
    const raw = String(data.get(key) ?? "").trim();
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isFinite(value)) throw new Error(`${trafficMeta[key].label} must be a valid number.`);
    if (!Number.isInteger(value)) throw new Error(`${trafficMeta[key].label} must be a whole number with no decimals.`);
    if (["u", "uf", "uc"].includes(key) && value % 5 !== 0) {
      throw new Error(`${trafficMeta[key].label} must be entered in 5 ${trafficUnits.value === "metric" ? "km/h" : "mph"} increments.`);
    }
    if (["u", "uf", "uc"].includes(key) && value > (trafficUnits.value === "metric" ? 160 : 100)) {
      throw new Error(`${trafficMeta[key].label} cannot exceed ${trafficUnits.value === "metric" ? "160 km/h" : "100 mph"}.`);
    }
    if (["uf", "kj", "uc", "kc", "qmax"].includes(key) ? value <= 0 : value < 0) {
      throw new Error(`${trafficMeta[key].label} must be ${["uf", "kj", "uc", "kc", "qmax"].includes(key) ? "greater than zero" : "zero or greater"}.`);
    }
    values[key] = value;
  }
  if (Object.keys(values).length === 0) throw new Error("Enter at least one known value to solve the model.");
  return values;
}

function assignValue(state, key, value) {
  if (!Number.isFinite(value)) return false;
  if (key in state) return isClose(state[key], value);
  state[key] = value;
  return true;
}

function expandTrafficState(seed) {
  const state = { ...seed };
  for (let pass = 0; pass < 8; pass += 1) {
    let changed = false;
    const put = (key, value) => {
      if (!(key in state)) {
        if (assignValue(state, key, value)) changed = true;
      } else if (!isClose(state[key], value)) {
        return false;
      }
      return true;
    };

    if ("uf" in state && "kj" in state && "k" in state) {
      if (!put("u", state.uf * (1 - state.k / state.kj))) return { state, inconsistent: true };
    }
    if ("u" in state && "uf" in state && "kj" in state) {
      if (!put("k", state.kj * (1 - state.u / state.uf))) return { state, inconsistent: true };
    }
    if ("u" in state && "uf" in state && "k" in state && !isClose(state.k, state.kj ?? NaN)) {
      const denominator = 1 - state.u / state.uf;
      if (Math.abs(denominator) > 1e-12 && !put("kj", state.k / denominator)) return { state, inconsistent: true };
    }
    if ("u" in state && "k" in state && "kj" in state && Math.abs(1 - state.k / state.kj) > 1e-12) {
      if (!put("uf", state.u / (1 - state.k / state.kj))) return { state, inconsistent: true };
    }
    if ("kj" in state && !put("kc", state.kj / 2)) return { state, inconsistent: true };
    if ("kc" in state && !put("kj", state.kc * 2)) return { state, inconsistent: true };
    if ("uf" in state && !put("uc", state.uf / 2)) return { state, inconsistent: true };
    if ("uc" in state && !put("uf", state.uc * 2)) return { state, inconsistent: true };
    if ("uf" in state && "kj" in state && !put("qmax", state.uf * state.kj / 4)) return { state, inconsistent: true };
    if ("qmax" in state && "uf" in state && state.uf > 0 && !put("kj", 4 * state.qmax / state.uf)) return { state, inconsistent: true };
    if ("qmax" in state && "kj" in state && state.kj > 0 && !put("uf", 4 * state.qmax / state.kj)) return { state, inconsistent: true };
    if ("q" in state && "u" in state && state.u > 0) {
      if (!put("k", state.q / state.u)) return { state, inconsistent: true };
    }
    if ("q" in state && "k" in state && state.k > 0) {
      if (!put("u", state.q / state.k)) return { state, inconsistent: true };
    }
    if ("u" in state && "k" in state) {
      if (!put("q", state.u * state.k)) return { state, inconsistent: true };
    }
    if (!changed) break;
  }
  return { state, inconsistent: false };
}

function validateTrafficState(state) {
  if (state.u !== undefined && state.u < -1e-8) return "Speed cannot be negative.";
  if (state.uf !== undefined && state.uf <= 0) return "Free-flow speed must be greater than zero.";
  if (state.k !== undefined && state.k < -1e-8) return "Density cannot be negative.";
  if (state.kj !== undefined && state.kj <= 0) return "Jam density must be greater than zero.";
  if (state.kc !== undefined && state.kc <= 0) return "Critical density must be greater than zero.";
  if (state.uc !== undefined && state.uc <= 0) return "Critical speed must be greater than zero.";
  if (state.qmax !== undefined && state.qmax <= 0) return "Road capacity must be greater than zero.";
  if (state.k !== undefined && state.kj !== undefined && state.k > state.kj + 1e-8) return "Density cannot exceed jam density.";
  if (state.u !== undefined && state.uf !== undefined && state.u > state.uf + 1e-8) return "Speed cannot exceed free-flow speed.";
  if (state.uf !== undefined && state.kj !== undefined) {
    const capacity = state.uf * state.kj / 4;
    if (state.qmax !== undefined && !isClose(state.qmax, capacity)) return "Road capacity must equal uf × kj / 4.";
    if (state.q !== undefined && state.q > capacity + 1e-8 * Math.max(1, capacity)) {
      return `Flow exceeds Greenshields capacity (${formatNumber(capacity)} veh/h).`;
    }
  }
  return "";
}

function solveTraffic(inputs) {
  const seeds = [];
  if ("q" in inputs && "uf" in inputs && "kj" in inputs && !("k" in inputs)) {
    const capacity = inputs.uf * inputs.kj / 4;
    if (inputs.q > capacity + 1e-8 * Math.max(1, capacity)) {
      throw new Error(`Flow exceeds Greenshields capacity (${formatNumber(capacity)} veh/h).`);
    }
    const discriminant = 1 - (4 * inputs.q) / (inputs.uf * inputs.kj);
    const root = Math.sqrt(Math.max(0, discriminant));
    const low = (inputs.kj / 2) * (1 - root);
    const high = (inputs.kj / 2) * (1 + root);
    if (isClose(low, high)) {
      seeds.push({ ...inputs, k: low, branch: "Critical point (roots coincide)" });
    } else {
      seeds.push({ ...inputs, k: low, branch: "Uncongested branch" });
      seeds.push({ ...inputs, k: high, branch: "Congested branch" });
    }
  } else {
    seeds.push({ ...inputs });
  }

  const candidates = seeds.map((seed) => {
    const branch = seed.branch;
    delete seed.branch;
    const expanded = expandTrafficState(seed);
    return { ...expanded, branch };
  });

  const valid = candidates.filter((candidate) => {
    if (candidate.inconsistent) return false;
    return !validateTrafficState(candidate.state);
  });
  if (valid.length === 0) {
    if (candidates.some((candidate) => candidate.inconsistent)) {
      throw new Error("The entered values are inconsistent with q = uk and the Greenshields speed-density relationship.");
    }
    const reason = candidates.map((candidate) => validateTrafficState(candidate.state)).find(Boolean);
    throw new Error(reason || "These values do not produce a physically valid Greenshields solution.");
  }
  return valid.map(({ state, branch }) => {
    if (state.uf !== undefined && state.kj !== undefined) {
      state.kc = state.kj / 2;
      state.uc = state.uf / 2;
      state.qmax = state.uf * state.kj / 4;
    }
    return { state, branch };
  });
}

function formatNumber(value) {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(Math.abs(value) < 1e-10 ? 0 : value);
}

function formatSpeed(value) {
  const maximum = trafficUnits.value === "metric" ? 160 : 100;
  return formatNumber(Math.min(maximum, Math.round(value / 5) * 5));
}

function formatDecimal(value) {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .format(Math.abs(value) < 1e-10 ? 0 : value);
}

function trafficUnit(key) {
  if (key === "q" || key === "qmax") return "veh/h";
  if (key === "k" || key === "kj" || key === "kc") return trafficUnits.value === "metric" ? "veh/km" : "veh/mi";
  return trafficUnits.value === "metric" ? "km/h" : "mph";
}

function metricCard(key, value) {
  const formattedValue = ["u", "uf", "uc"].includes(key) ? formatSpeed(value) : formatNumber(value);
  return `<div class="metric-card"><span class="metric-label">${trafficMeta[key].label} <i>${trafficMeta[key].symbol}</i></span><strong class="metric-value">${formattedValue} <small>${trafficUnit(key)}</small></strong></div>`;
}

function whiteboardMarkup(knownMarkup, steps, subtitle) {
  const content = steps.length
    ? `<ol class="whiteboard-steps">${steps.map((step) => `<li><span class="board-step-title">${step.title}</span><div class="board-equation">${step.equation}</div></li>`).join("")}</ol>`
    : `<p class="board-empty">These known values do not determine another quantity yet. Add more information to continue the solution.</p>`;
  return `
    <section class="whiteboard" aria-label="Step-by-step worked solution">
      <div class="whiteboard-header">
        <span class="board-indicator" aria-hidden="true"></span>
        <span class="board-heading">WORKED SOLUTION</span>
        <span class="board-subtitle">${subtitle}</span>
      </div>
      <div class="whiteboard-body">
        <div class="board-known"><span class="board-label">GIVEN</span>${knownMarkup}</div>
        ${content}
      </div>
    </section>`;
}

function trafficWhiteboard(inputs, state, branch) {
  const steps = [];
  const speedAvailable = "u" in inputs || ("q" in inputs && "k" in inputs);
  const densityAvailable = "k" in inputs || ("q" in inputs && "u" in inputs);
  if (branch && "q" in state && "uf" in state && "kj" in state) {
    const discriminant = 1 - (4 * state.q) / (state.uf * state.kj);
    const sign = branch === "Congested branch" ? "+" : "−";
    steps.push({
      title: `Density from flow · ${branch}`,
      equation: `Δ = 1 − 4q/(u<sub>f</sub>k<sub>j</sub>) = 1 − (4 × ${formatNumber(state.q)})/(${formatNumber(state.uf)} × ${formatNumber(state.kj)}) = <b>${formatNumber(discriminant)}</b><br>k = (k<sub>j</sub>/2)(1 ${sign} √Δ) = <b>${formatNumber(state.k)} ${trafficUnit("k")}</b>`
    });
  } else if (!("k" in inputs) && "q" in inputs && "u" in inputs && state.k !== undefined) {
    steps.push({
      title: "Density from flow and speed",
      equation: `k = q/u = ${formatNumber(state.q)} / ${formatSpeed(state.u)} = <b>${formatNumber(state.k)} ${trafficUnit("k")}</b>`
    });
  } else if (!("k" in inputs) && "u" in inputs && "uf" in inputs && "kj" in inputs && state.k !== undefined) {
    steps.push({
      title: "Density from speed",
      equation: `k = k<sub>j</sub>(1 − u/u<sub>f</sub>) = ${formatNumber(state.kj)}(1 − ${formatSpeed(state.u)}/${formatSpeed(state.uf)}) = <b>${formatNumber(state.k)} ${trafficUnit("k")}</b>`
    });
  }

  if (!("u" in inputs) && "q" in inputs && "k" in inputs && state.u !== undefined) {
    steps.push({
      title: "Speed from flow and density",
      equation: `u = q/k = ${formatNumber(state.q)} / ${formatNumber(state.k)} = <b>${formatSpeed(state.u)} ${trafficUnit("u")}</b>`
    });
  } else if (!("u" in inputs) && "uf" in state && "kj" in state && "k" in state && state.u !== undefined) {
    steps.push({
      title: "Speed from the Greenshields model",
      equation: `u = u<sub>f</sub>(1 − k/k<sub>j</sub>) = ${formatNumber(state.uf)}(1 − ${formatNumber(state.k)}/${formatNumber(state.kj)}) = <b>${formatSpeed(state.u)} ${trafficUnit("u")}</b>`
    });
  }

  if (!("uf" in inputs) && "uc" in inputs && state.uf !== undefined) {
    steps.push({
      title: "Free-flow speed from critical speed",
      equation: `u<sub>f</sub> = 2u<sub>c</sub> = 2 × ${formatNumber(state.uc)} = <b>${formatSpeed(state.uf)} ${trafficUnit("uf")}</b>`
    });
  } else if (!("uf" in inputs) && speedAvailable && densityAvailable && "kj" in inputs && state.uf !== undefined) {
    steps.push({
      title: "Free-flow speed",
      equation: `u<sub>f</sub> = u/(1 − k/k<sub>j</sub>) = ${formatSpeed(state.u)}/(1 − ${formatNumber(state.k)}/${formatNumber(state.kj)}) = <b>${formatSpeed(state.uf)} ${trafficUnit("uf")}</b>`
    });
  } else if (!("uf" in inputs) && "qmax" in inputs && ("kj" in inputs || "kc" in inputs) && state.uf !== undefined) {
    const jamValue = "kj" in inputs
      ? formatNumber(state.kj)
      : `2 × ${formatNumber(state.kc)}`;
    steps.push({
      title: "Free-flow speed from capacity",
      equation: `u<sub>f</sub> = 4q<sub>max</sub>/k<sub>j</sub> = (4 × ${formatNumber(state.qmax)})/(${jamValue}) = <b>${formatSpeed(state.uf)} ${trafficUnit("uf")}</b>`
    });
  }

  if (!("kj" in inputs) && "kc" in inputs && state.kj !== undefined) {
    steps.push({
      title: "Jam density from critical density",
      equation: `k<sub>j</sub> = 2k<sub>c</sub> = 2 × ${formatNumber(state.kc)} = <b>${formatNumber(state.kj)} ${trafficUnit("kj")}</b>`
    });
  } else if (!("kj" in inputs) && "qmax" in inputs && ("uf" in inputs || "uc" in inputs) && state.kj !== undefined) {
    steps.push({
      title: "Jam density from capacity",
      equation: `k<sub>j</sub> = 4q<sub>max</sub>/u<sub>f</sub> = (4 × ${formatNumber(state.qmax)})/${formatNumber(state.uf)} = <b>${formatNumber(state.kj)} ${trafficUnit("kj")}</b>`
    });
  } else if (!("kj" in inputs) && speedAvailable && densityAvailable && ("uf" in inputs || "uc" in inputs) && state.kj !== undefined) {
    steps.push({
      title: "Jam density",
      equation: `k<sub>j</sub> = k/(1 − u/u<sub>f</sub>) = ${formatNumber(state.k)}/(1 − ${formatSpeed(state.u)}/${formatSpeed(state.uf)}) = <b>${formatNumber(state.kj)} ${trafficUnit("kj")}</b>`
    });
  }

  if (!("q" in inputs) && state.q !== undefined && state.u !== undefined && state.k !== undefined) {
    steps.push({
      title: "Flow",
      equation: `q = uk = ${formatSpeed(state.u)} × ${formatNumber(state.k)} = <b>${formatNumber(state.q)} veh/h</b>`
    });
  }
  if (!("kc" in inputs) && state.kc !== undefined && state.kj !== undefined) {
    steps.push({
      title: "Critical density",
      equation: `k<sub>c</sub> = k<sub>j</sub>/2 = ${formatNumber(state.kj)}/2 = <b>${formatNumber(state.kc)} ${trafficUnit("kc")}</b>`
    });
  }
  if (!("uc" in inputs) && state.uc !== undefined && state.uf !== undefined) {
    steps.push({
      title: "Critical speed",
      equation: `u<sub>c</sub> = u<sub>f</sub>/2 = ${formatSpeed(state.uf)}/2 = <b>${formatSpeed(state.uc)} ${trafficUnit("uc")}</b>`
    });
  }
  if (!("qmax" in inputs) && state.qmax !== undefined && state.uf !== undefined && state.kj !== undefined) {
    steps.push({
      title: "Road capacity",
      equation: `q<sub>max</sub> = u<sub>f</sub>k<sub>j</sub>/4 = (${formatSpeed(state.uf)} × ${formatNumber(state.kj)})/4 = <b>${formatNumber(state.qmax)} veh/h</b>`
    });
  }

  const knownMarkup = Object.entries(inputs).map(([key, value]) =>
    `<span>${trafficMeta[key].symbol} = ${["u", "uf", "uc"].includes(key) ? formatSpeed(value) : formatNumber(value)} <small>${trafficUnit(key)}</small></span>`
  ).join("");
  return whiteboardMarkup(knownMarkup, steps, "Greenshields model");
}

function renderTraffic(solutions, inputs) {
  const allKeys = ["u", "uf", "q", "k", "kj", "uc", "kc", "qmax"];
  const results = solutions.map(({ state, branch }) => {
    const cards = allKeys.filter((key) => key in state).map((key) => metricCard(key, state[key])).join("");
    const missing = allKeys.filter((key) => !(key in state));
    const label = branch || (missing.length ? "Derived values" : "Solution");
    const branchCard = branch
      ? `<div class="branch-card"><h4>${branch}</h4><div class="branch-row"><span>Density <strong>${formatNumber(state.k)} ${trafficUnit("k")}</strong></span><span>Speed <strong>${formatSpeed(state.u)} ${trafficUnit("u")}</strong></span><span>Flow <strong>${formatNumber(state.q)} veh/h</strong></span></div></div>`
      : "";
    return `<section class="solution-block"><div class="result-heading"><h3>${label}</h3><span>${missing.length ? "Some values need more known variables" : "All model values determined"}</span></div><div class="metrics-grid">${cards}</div>${branchCard}${trafficWhiteboard(inputs, state, branch)}${missing.length ? `<p class="notice">To determine the remaining variables (${missing.map((key) => trafficMeta[key].label.toLowerCase()).join(", ")}), enter additional known values.</p>` : ""}</section>`;
  }).join("");
  const rootNote = solutions.length > 1
    ? `<p class="notice">Both mathematical density roots are shown: the lower root is uncongested; the higher root is congested.</p>`
    : solutions.some(({ branch }) => branch?.startsWith("Critical"))
      ? `<p class="notice">At capacity, the two mathematical density roots coincide at critical density.</p>`
    : "";
  trafficResult.innerHTML = `${results}${rootNote}`;
}

trafficForm.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const inputs = parseTrafficInputs();
    renderTraffic(solveTraffic(inputs), inputs);
  } catch (error) {
    trafficResult.innerHTML = `<div class="result-error" role="alert">${error.message}</div>`;
  }
});

trafficForm.addEventListener("reset", () => { trafficResult.innerHTML = ""; });

function addInterval(start = 0, end = 1) {
  const row = document.createElement("div");
  row.className = "interval-row";
  row.innerHTML = `
    <input type="number" name="start" min="0" step="1" value="${start}" aria-label="Interval start time">
    <input type="number" name="end" min="0" step="1" value="${end}" aria-label="Interval end time">
    <input type="number" name="arrival" min="0" step="1" placeholder="e.g. 900" aria-label="Arrival rate">
    <input type="number" name="service" min="0" step="1" placeholder="e.g. 1200" aria-label="Service rate">
    <button class="remove-interval" type="button" aria-label="Remove interval">×</button>`;
  row.querySelector(".remove-interval").addEventListener("click", () => {
    if (intervalRows.children.length === 1) {
      row.querySelectorAll("input").forEach((input) => { input.value = ""; });
    } else {
      row.remove();
    }
    queueResult.innerHTML = "";
  });
  row.querySelectorAll("input").forEach((input) => input.addEventListener("input", () => { queueResult.innerHTML = ""; }));
  intervalRows.append(row);
}

addInterval(0, 1);
document.querySelector("#add-interval").addEventListener("click", () => {
  const last = intervalRows.lastElementChild;
  const start = Number(last.querySelector('[name="end"]').value);
  const end = start + 1;
  addInterval(Number.isFinite(start) ? start : 0, end);
});

queueUnits.addEventListener("change", () => {
  const factor = currentQueueUnits === "hour" ? 60 : 1 / 60;
  intervalRows.querySelectorAll(".interval-row").forEach((row) => {
    for (const name of ["start", "end"]) {
      const input = row.querySelector(`[name="${name}"]`);
      convertInput(input, factor);
    }
    for (const name of ["arrival", "service"]) {
      const input = row.querySelector(`[name="${name}"]`);
      convertInput(input, 1 / factor);
    }
  });
  currentQueueUnits = queueUnits.value;
  queueResult.innerHTML = "";
});

function parseIntervals() {
  const rows = [...intervalRows.querySelectorAll(".interval-row")];
  if (!rows.length) throw new Error("Add at least one rate interval.");
  const intervals = rows.map((row, index) => {
    const fields = ["start", "end", "arrival", "service"];
    const values = {};
    for (const field of fields) {
      const raw = row.querySelector(`[name="${field}"]`).value.trim();
      if (!raw) throw new Error(`Enter a value for ${field} in interval ${index + 1}.`);
      values[field] = Number(raw);
      if (!Number.isFinite(values[field])) throw new Error(`Interval ${index + 1} has an invalid ${field} value.`);
      if (!Number.isInteger(values[field])) throw new Error(`${field} in interval ${index + 1} must be a whole number with no decimals.`);
    }
    if (values.start < 0) throw new Error(`Interval ${index + 1} cannot start before time zero.`);
    if (values.end <= values.start) throw new Error(`Interval ${index + 1} must end after it starts.`);
    if (values.arrival < 0 || values.service < 0) throw new Error(`Arrival and service rates in interval ${index + 1} cannot be negative.`);
    return values;
  });
  if (!isClose(intervals[0].start, 0)) throw new Error("The first interval must start at time zero.");
  for (let index = 1; index < intervals.length; index += 1) {
    if (!isClose(intervals[index].start, intervals[index - 1].end)) {
      throw new Error(`Interval ${index + 1} must start exactly when interval ${index} ends.`);
    }
  }
  return intervals;
}

function simulateQueue(intervals) {
  let queue = 0;
  let totalArrivals = 0;
  let totalDepartures = 0;
  let totalArea = 0;
  let maxQueue = 0;
  const clearanceTimes = [];
  const summary = [];

  intervals.forEach((interval) => {
    const duration = interval.end - interval.start;
    const startQueue = queue;
    const netRate = interval.arrival - interval.service;
    let area;
    let clearAt = null;
    if (netRate >= 0) {
      queue = startQueue + netRate * duration;
      area = (startQueue + queue) * duration / 2;
    } else {
      const emptyAfter = startQueue / -netRate;
      if (startQueue > 0 && emptyAfter <= duration + 1e-10) {
        clearAt = interval.start + Math.min(emptyAfter, duration);
        clearanceTimes.push(clearAt);
        area = startQueue * Math.min(emptyAfter, duration) / 2;
        queue = 0;
      } else {
        queue = Math.max(0, startQueue + netRate * duration);
        area = (startQueue + queue) * duration / 2;
      }
    }
    const arrivals = interval.arrival * duration;
    const departures = arrivals + startQueue - queue;
    totalArrivals += arrivals;
    totalDepartures += departures;
    totalArea += area;
    maxQueue = Math.max(maxQueue, startQueue, queue);
    summary.push({
      ...interval,
      startQueue,
      queue,
      cumulativeArrivals: totalArrivals,
      cumulativeDepartures: totalDepartures,
      area,
      clearAt
    });
  });

  const endTime = intervals[intervals.length - 1].end;
  const duration = endTime - intervals[0].start;
  const lastInterval = intervals[intervals.length - 1];
  let finalClearance = "";
  if (queue <= 1e-10) {
    finalClearance = clearanceTimes.length
      ? `The final queue clears at t = ${formatNumber(clearanceTimes[clearanceTimes.length - 1])} ${queueUnits.value === "hour" ? "h" : "min"}.`
      : "No queue forms during the analysis period.";
  } else if (lastInterval.service > lastInterval.arrival) {
    const forecast = endTime + queue / (lastInterval.service - lastInterval.arrival);
    finalClearance = `The queue is not empty at the end of the analysis period. If the final rates continue, it clears at t = ${formatNumber(forecast)} ${queueUnits.value === "hour" ? "h" : "min"}.`;
  } else {
    finalClearance = "The queue is not empty at the end of the analysis period and will not clear if the final rates continue.";
  }

  return {
    summary,
    totalArrivals,
    totalDepartures,
    totalArea,
    totalDelayHours: queueUnits.value === "hour" ? totalArea : totalArea / 60,
    averageQueue: duration > 0 ? totalArea / duration : 0,
    averageDelay: totalArrivals > 0 ? totalArea / totalArrivals : null,
    maxQueue,
    finalQueue: queue,
    duration,
    finalClearance
  };
}

function queueMetric(label, value, unit) {
  return `<div class="metric-card"><span class="metric-label">${label}</span><strong class="metric-value">${formatNumber(value)} <small>${unit}</small></strong></div>`;
}

function queueWhiteboard(result) {
  const timeUnit = queueUnits.value === "hour" ? "h" : "min";
  const steps = [];
  result.summary.forEach((row, index) => {
    const duration = row.end - row.start;
    const arrivals = row.arrival * duration;
    const serviceCapacity = row.service * duration;
    const departures = arrivals + row.startQueue - row.queue;
    const noQueueForms = row.startQueue <= 1e-10 && row.arrival <= row.service;
    let queueEquation;
    let delayEquation;

    if (noQueueForms) {
      queueEquation = `Q<sub>start</sub> = 0 and λ ≤ μ, so Q<sub>end</sub> = <b>0 vehicles</b>.`;
      delayEquation = `Area<sub>${index + 1}</sub> = <b>0 veh·${timeUnit}</b>.`;
    } else if (row.clearAt !== null) {
      const queuedTime = row.clearAt - row.start;
      queueEquation = `t<sub>clear</sub> = t<sub>start</sub> + Q<sub>start</sub>/(μ − λ) = ${formatNumber(row.start)} + ${formatNumber(row.startQueue)}/(${formatNumber(row.service)} − ${formatNumber(row.arrival)}) = <b>${formatNumber(row.clearAt)} ${timeUnit}</b>; Q<sub>end</sub> = <b>0 vehicles</b>.`;
      delayEquation = `Area<sub>${index + 1}</sub> = ½Q<sub>start</sub>(t<sub>clear</sub> − t<sub>start</sub>) = ½ × ${formatNumber(row.startQueue)} × ${formatNumber(queuedTime)} = <b>${formatNumber(row.area)} veh·${timeUnit}</b>.`;
    } else {
      queueEquation = `Q<sub>end</sub> = Q<sub>start</sub> + (λ − μ)Δt = ${formatNumber(row.startQueue)} + (${formatNumber(row.arrival)} − ${formatNumber(row.service)}) × ${formatNumber(duration)} = <b>${formatNumber(row.queue)} vehicles</b>.`;
      delayEquation = `Area<sub>${index + 1}</sub> = ½(Q<sub>start</sub> + Q<sub>end</sub>)Δt = ½(${formatNumber(row.startQueue)} + ${formatNumber(row.queue)}) × ${formatNumber(duration)} = <b>${formatNumber(row.area)} veh·${timeUnit}</b>.`;
    }

    steps.push({
      title: `Interval ${index + 1} · ${formatNumber(row.start)}–${formatNumber(row.end)} ${timeUnit}`,
      equation: `<span class="equation-line">λ = ${formatNumber(row.arrival)} veh/${timeUnit}, μ = ${formatNumber(row.service)} veh/${timeUnit}, Δt = ${formatNumber(duration)} ${timeUnit}</span>
        <span class="equation-line">Arrivals: A<sub>${index + 1}</sub> = λΔt = ${formatNumber(row.arrival)} × ${formatNumber(duration)} = <b>${formatNumber(arrivals)} vehicles</b></span>
        <span class="equation-line">Potential service capacity: μΔt = ${formatNumber(row.service)} × ${formatNumber(duration)} = ${formatNumber(serviceCapacity)} vehicles</span>
        <span class="equation-line">${queueEquation}</span>
        <span class="equation-line">Actual departures: D<sub>${index + 1}</sub> = A<sub>${index + 1}</sub> + Q<sub>start</sub> − Q<sub>end</sub> = ${formatNumber(arrivals)} + ${formatNumber(row.startQueue)} − ${formatNumber(row.queue)} = <b>${formatNumber(departures)} vehicles</b></span>
        <span class="equation-line">Cumulative totals: A(t<sub>${index + 1}</sub>) = <b>${formatNumber(row.cumulativeArrivals)}</b>, D(t<sub>${index + 1}</sub>) = <b>${formatNumber(row.cumulativeDepartures)}</b></span>
        <span class="equation-line">${delayEquation}</span>`
    });
  });

  const totalDelay = queueUnits.value === "hour" ? result.totalArea : result.totalArea / 60;
  steps.push({
    title: "Analysis totals and averages",
    equation: `<span class="equation-line">Maximum queue: max Q(t) = <b>${formatNumber(result.maxQueue)} vehicles</b>; final queue = <b>${formatNumber(result.finalQueue)} vehicles</b>.</span>
      <span class="equation-line">Total delay: Σ interval areas = ${formatNumber(result.totalArea)} veh·${timeUnit}${queueUnits.value === "minute" ? ` ÷ 60 = ${formatNumber(totalDelay)} veh·h` : ""}.</span>
      <span class="equation-line">Average queue: total delay / T = ${formatNumber(result.totalArea)} / ${formatNumber(result.duration)} = <b>${formatNumber(result.averageQueue)} vehicles</b>.</span>
      <span class="equation-line">${result.averageDelay === null
        ? "Average delay per arrival is undefined because no vehicles arrived."
        : `Average delay: total delay / all arrivals = ${formatNumber(result.totalArea)} / ${formatNumber(result.totalArrivals)} = <b>${formatNumber(result.averageDelay)} ${timeUnit}</b>.`}</span>`
  });

  const knownMarkup = `<span>Q(0) = 0 vehicles</span><span>${result.summary.length} rate interval${result.summary.length === 1 ? "" : "s"}</span><span>T = ${formatNumber(result.duration)} ${timeUnit}</span>`;
  return whiteboardMarkup(knownMarkup, steps, "Deterministic D/D/1");
}

function renderQueue(result) {
  const timeUnit = queueUnits.value === "hour" ? "h" : "min";
  const rows = result.summary.map((row, index) => `
    <tr>
      <td>${index + 1}: ${formatNumber(row.start)}–${formatNumber(row.end)} ${timeUnit}</td>
      <td>${formatNumber(row.cumulativeArrivals)}</td>
      <td>${formatNumber(row.cumulativeDepartures)}</td>
      <td>${formatNumber(row.queue)}</td>
      <td>${formatNumber(row.area)} veh·${timeUnit}</td>
    </tr>`).join("");
  const delayExtra = result.averageDelay === null
    ? ""
    : queueUnits.value === "hour"
      ? ` <small>(${formatNumber(result.averageDelay * 60)} min)</small>`
      : ` <small>(${formatNumber(result.averageDelay / 60)} h)</small>`;
  queueResult.innerHTML = `
    <section class="solution-block">
      <div class="result-heading"><h3>Queue analysis</h3><span>Exact piecewise-linear queue profile</span></div>
      <div class="metrics-grid">
        ${queueMetric("Maximum queue", result.maxQueue, "vehicles")}
        ${queueMetric("Final queue", result.finalQueue, "vehicles")}
        ${queueMetric("Total vehicle delay", result.totalDelayHours, "veh·h")}
        ${queueMetric("Average queue length", result.averageQueue, "vehicles")}
        <div class="metric-card"><span class="metric-label">Average delay per arrival</span><strong class="metric-value">${result.averageDelay === null ? "—" : formatNumber(result.averageDelay)} <small>${timeUnit}</small>${delayExtra}</strong></div>
        ${queueMetric("Total arrivals", result.totalArrivals, "vehicles")}
      </div>
      <p class="notice">${result.finalClearance} Total departures: ${formatNumber(result.totalDepartures)} vehicles. Actual departures never exceed available arrivals or service capacity.</p>
      <h4 class="steps-title">Interval calculations</h4>
      <div class="summary-table-wrap"><table class="summary-table">
        <thead><tr><th>Interval</th><th>Cumulative arrivals</th><th>Actual departures</th><th>Queue at end</th><th>Delay in interval</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      ${queueWhiteboard(result)}
    </section>`;
}

queueForm.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    renderQueue(simulateQueue(parseIntervals()));
  } catch (error) {
    queueResult.innerHTML = `<div class="result-error" role="alert">${error.message}</div>`;
  }
});

queueForm.addEventListener("reset", (event) => {
  event.preventDefault();
  intervalRows.innerHTML = "";
  addInterval(0, 1);
  queueResult.innerHTML = "";
});

function renderSignalMovementInputs() {
  signalMovements.innerHTML = signalMovementNames.map((movement, index) => `
    <tr class="signal-input-row" data-movement="${index}">
      <td>${movement}</td>
      <td><input type="number" name="demand" min="0" step="1" inputmode="numeric" aria-label="${movement} demand in vehicles per hour"></td>
      <td><select name="phase" aria-label="${movement} signal phase">${[1, 2, 3, 4, 5].map((phase) => `<option value="${phase}">${phase}</option>`).join("")}</select></td>
      <td><input type="number" name="saturationFlow" min="1" step="1" inputmode="numeric" aria-label="${movement} saturation flow in vehicles per hour"></td>
      <td><output class="signal-headway" aria-label="${movement} saturation headway">—</output></td>
      <td><input type="number" name="initialQueueDelay" min="0" step="any" inputmode="decimal" aria-label="${movement} initial queue delay in seconds per vehicle" placeholder="required for LOS"></td>
    </tr>`).join("");
  signalMovements.querySelectorAll(".signal-input-row").forEach((row) => {
    row.querySelector('[name="saturationFlow"]').addEventListener("input", () => {
      updateSignalHeadway(row);
      signalResult.innerHTML = "";
    });
    row.querySelectorAll("input, select").forEach((input) => {
      input.addEventListener("input", () => { signalResult.innerHTML = ""; });
      input.addEventListener("change", () => { signalResult.innerHTML = ""; });
    });
  });
}

function updateSignalHeadway(row) {
  const saturationFlow = Number(row.querySelector('[name="saturationFlow"]').value);
  row.querySelector(".signal-headway").textContent =
    Number.isFinite(saturationFlow) && saturationFlow > 0
      ? formatDecimal(3600 / saturationFlow)
      : "—";
}

function updateSignalPhaseRows() {
  const phaseCount = Number(signalForm.elements.namedItem("phaseCount").value);
  signalForm.querySelectorAll(".phase-green-row").forEach((row) => {
    row.classList.toggle("hidden", Number(row.dataset.phase) > phaseCount);
  });
}

function parseSignalInputs() {
  const read = (name, label, { optional = false, min = 0, max = Infinity, interval } = {}) => {
    const raw = signalForm.elements.namedItem(name).value.trim();
    if (!raw && optional) return null;
    if (!raw) throw new Error(`Enter ${label}.`);
    const value = Number(raw);
    if (!Number.isFinite(value) || value < min) {
      throw new Error(`${label} must be a finite number no less than ${min}.`);
    }
    if (value > max) {
      throw new Error(`${label} must be no more than ${max}.`);
    }
    if (interval !== undefined && value % interval !== 0) {
      throw new Error(`${label} must be entered in ${interval} mph increments.`);
    }
    return value;
  };
  const phaseCount = Number(signalForm.elements.namedItem("phaseCount").value);
  const enteredCycle = read("cycle", "cycle length", { optional: true, min: 0.01 });
  const targetCriticalVc = read("targetVc", "target critical v/c", { optional: true, min: 0.01 });
  if (targetCriticalVc !== null && targetCriticalVc > 1) {
    throw new Error("Target critical v/c must be no greater than 1.00.");
  }

  const approachSpeed = read("approachSpeed", "approach speed", { min: 0.01, max: 100, interval: 5 });
  const crossWidth = read("crossWidth", "cross-street width to clear", { optional: true, min: 0.01 });
  const vehicleLength = read("vehicleLength", "design vehicle length", { min: 0.01 });
  const reactionTime = read("reactionTime", "driver reaction time");
  const deceleration = read("deceleration", "deceleration rate", { min: 0.01 });
  const grade = read("grade", "approach grade");
  const speedFps = approachSpeed * 5280 / 3600;
  const yellowDenominator = 2 * (deceleration + 32.2 * grade);
  if (yellowDenominator <= 0) {
    throw new Error("Deceleration plus grade adjustment must be greater than zero for the yellow interval.");
  }
  const yellow = reactionTime + speedFps / yellowDenominator;
  const allRed = crossWidth === null ? null : (crossWidth + vehicleLength) / speedFps;

  const phases = [];
  for (let phase = 1; phase <= phaseCount; phase += 1) {
    const startupComponents = [1, 2, 3, 4].map((component) =>
      read(`delta-${phase}-${component}`, `start-up lost-time component δ${component} for phase ${phase}`)
    );
    const unusedYellow = read(`unused-yellow-${phase}`, `unused yellow time for phase ${phase}`);
    const allRedLost = read(`all-red-lost-${phase}`, `all-red lost time for phase ${phase}`);
    phases.push({
      phase,
      displayedGreen: read(`green-${phase}`, `displayed green for phase ${phase}`, { optional: true }),
      startupComponents,
      unusedYellow,
      allRedLost,
      startupLost: startupComponents.reduce((sum, component) => sum + component, 0),
      clearanceLost: unusedYellow + allRedLost
    });
  }
  const lostTime = phases.reduce((sum, phase) => sum + phase.startupLost + phase.clearanceLost, 0);
  const hasManualGreens = phases.some((phase) => phase.displayedGreen !== null);
  if (hasManualGreens && phases.some((phase) => phase.displayedGreen === null)) {
    throw new Error("Enter displayed green for every active phase, or leave all displayed-green fields blank.");
  }
  if (hasManualGreens && enteredCycle === null) {
    throw new Error("Enter a cycle length to analyze manually entered displayed greens, or leave all displayed greens blank for calculated timing.");
  }
  if (hasManualGreens && allRed === null) {
    throw new Error("Enter the cross-street width to convert manually entered displayed greens to effective green.");
  }
  if (enteredCycle !== null && enteredCycle <= lostTime) {
    throw new Error("Cycle length must be greater than total lost time.");
  }

  const movements = [...signalMovements.querySelectorAll(".signal-input-row")].map((row, index) => {
    const movement = signalMovementNames[index];
    const demandRaw = row.querySelector('[name="demand"]').value.trim();
    const saturationRaw = row.querySelector('[name="saturationFlow"]').value.trim();
    const initialQueueRaw = row.querySelector('[name="initialQueueDelay"]').value.trim();
    if (!demandRaw) throw new Error(`Enter the demand for ${movement}.`);
    if (!saturationRaw) throw new Error(`Enter the saturation flow for ${movement}.`);
    const demand = Number(demandRaw);
    const saturationFlow = Number(saturationRaw);
    const initialQueueDelay = initialQueueRaw === "" ? null : Number(initialQueueRaw);
    if (!Number.isFinite(demand) || !Number.isInteger(demand) || demand < 0) {
      throw new Error(`${movement} demand must be a whole number zero or greater.`);
    }
    if (!Number.isFinite(saturationFlow) || !Number.isInteger(saturationFlow) || saturationFlow <= 0) {
      throw new Error(`${movement} saturation flow must be a whole number greater than zero.`);
    }
    if (initialQueueDelay !== null && (!Number.isFinite(initialQueueDelay) || initialQueueDelay < 0)) {
      throw new Error(`${movement} initial-queue delay must be zero or greater.`);
    }
    const phase = Number(row.querySelector('[name="phase"]').value);
    if (phase > phaseCount) {
      throw new Error(`${movement} is assigned to phase ${phase}, but only ${phaseCount} phase${phaseCount === 1 ? "" : "s"} ${phaseCount === 1 ? "is" : "are"} active.`);
    }
    return {
      movement,
      demand,
      phase,
      saturationFlow,
      headway: 3600 / saturationFlow,
      initialQueueDelay,
      flowRatio: demand / saturationFlow
    };
  });

  const criticalFlowRatios = phases.map((phase) => {
    const critical = movements
      .filter((movement) => movement.phase === phase.phase)
      .reduce((highest, movement) =>
        movement.flowRatio > highest.flowRatio
          ? { movement: movement.movement, flowRatio: movement.flowRatio }
          : highest,
      { movement: "", flowRatio: 0 });
    return { ...critical, phase: phase.phase };
  });
  const criticalFlowRatioSum = criticalFlowRatios.reduce((sum, phase) => sum + phase.flowRatio, 0);
  const optimumCycle = criticalFlowRatioSum < 1
    ? (1.5 * lostTime + 5) / (1 - criticalFlowRatioSum)
    : null;
  const minimumCycle = targetCriticalVc !== null && targetCriticalVc > criticalFlowRatioSum
    ? lostTime * targetCriticalVc / (targetCriticalVc - criticalFlowRatioSum)
    : null;
  if (targetCriticalVc !== null && minimumCycle === null) {
    throw new Error("The target critical v/c must be greater than the sum of critical flow ratios.");
  }
  if (enteredCycle === null && optimumCycle === null && targetCriticalVc === null) {
    throw new Error("Webster cycle length is not defined when the critical flow ratio sum is at least 1.00. Enter a target v/c greater than the sum, or a cycle length.");
  }
  const cycle = enteredCycle ?? (targetCriticalVc !== null ? minimumCycle : optimumCycle);
  const timingMethod = enteredCycle !== null
    ? "Entered cycle"
    : targetCriticalVc !== null ? "Minimum cycle for target v/c" : "Webster optimum";

  phases.forEach((phase, index) => {
    phase.lostTime = phase.startupLost + phase.clearanceLost;
    phase.criticalFlowRatio = criticalFlowRatios[index].flowRatio;
  });

  let effectiveGreens;
  let displayedGreens;
  if (hasManualGreens) {
    displayedGreens = phases.map((phase) => phase.displayedGreen);
    effectiveGreens = phases.map((phase) =>
      phase.displayedGreen + yellow + allRed - phase.lostTime);
    for (let index = 0; index < phases.length; index += 1) {
      if (effectiveGreens[index] <= 0) {
        throw new Error(`Phase ${index + 1} has no positive effective green after lost time.`);
      }
    }
    if (effectiveGreens.reduce((sum, green) => sum + green, 0) + lostTime > cycle + 1e-8) {
      throw new Error("The entered displayed greens and lost times exceed the cycle length.");
    }
  } else {
    const availableEffectiveGreen = cycle - lostTime;
    if (availableEffectiveGreen <= 0) throw new Error("The cycle must leave positive time for effective green.");
    effectiveGreens = criticalFlowRatioSum === 0
      ? phases.map(() => availableEffectiveGreen / phaseCount)
      : criticalFlowRatios.map((phase) => availableEffectiveGreen * phase.flowRatio / criticalFlowRatioSum);
    displayedGreens = allRed === null
      ? phases.map(() => null)
      : phases.map((phase, index) =>
        effectiveGreens[index] - yellow - allRed + phase.lostTime);
    if (displayedGreens.some((green) => green < -1e-8)) {
      throw new Error("The calculated effective-green split is shorter than its clearance intervals and lost time; revise the phase count, lost-time values, or geometry.");
    }
    displayedGreens = displayedGreens.map((green) => green === null ? null : Math.max(0, green));
  }

  const analysisPeriod = read("analysisPeriod", "analysis period", { optional: true, min: 0.000001 });
  const controllerFactor = read("controllerFactor", "controller adjustment factor", { optional: true });
  const filteringFactor = read("filteringFactor", "upstream filtering factor", { optional: true });
  const hasRandomDelayInputs = analysisPeriod !== null && controllerFactor !== null && filteringFactor !== null;
  const hasPartialRandomDelayInputs = [analysisPeriod, controllerFactor, filteringFactor].some((value) => value !== null) && !hasRandomDelayInputs;
  if (hasPartialRandomDelayInputs) {
    throw new Error("Enter analysis period T, controller factor k, and filtering factor I together, or leave all three blank.");
  }

  movements.forEach((movement) => {
    const phaseIndex = movement.phase - 1;
    const green = effectiveGreens[phaseIndex];
    const capacity = movement.saturationFlow * green / cycle;
    const volumeCapacity = capacity > 0 ? movement.demand / capacity : null;
    const delayDenominator = volumeCapacity === null ? null : 1 - volumeCapacity * green / cycle;
    const uniformDelay = delayDenominator !== null && delayDenominator > 0
      ? 0.5 * cycle * Math.pow(1 - green / cycle, 2) / delayDenominator
      : null;
    let randomDelay = null;
    if (hasRandomDelayInputs && volumeCapacity !== null) {
      const radicand = Math.pow(volumeCapacity - 1, 2) +
        (8 * controllerFactor * filteringFactor * volumeCapacity) / (capacity * analysisPeriod);
      if (radicand < 0 || !Number.isFinite(radicand)) {
        throw new Error(`Random delay could not be calculated for ${movement.movement} with the entered factors.`);
      }
      randomDelay = 900 * analysisPeriod *
        ((volumeCapacity - 1) + Math.sqrt(radicand));
    }
    const totalDelay = uniformDelay !== null && randomDelay !== null && movement.initialQueueDelay !== null
      ? uniformDelay + randomDelay + movement.initialQueueDelay
      : null;
    Object.assign(movement, {
      effectiveGreen: green,
      displayedGreen: displayedGreens[phaseIndex],
      capacity,
      volumeCapacity,
      uniformDelay,
      randomDelay,
      totalDelay,
      levelOfService: totalDelay === null ? null : signalLevelOfService(totalDelay)
    });
  });

  const totalDemand = movements.reduce((sum, movement) => sum + movement.demand, 0);
  const approachDelays = ["Northbound", "Southbound", "Eastbound", "Westbound"].map((approach) => {
    const approachMovements = movements.filter((movement) => movement.movement.startsWith(`${approach} `));
    const demand = approachMovements.reduce((sum, movement) => sum + movement.demand, 0);
    const complete = demand > 0 &&
      approachMovements.filter((movement) => movement.demand > 0).every((movement) => movement.totalDelay !== null);
    return {
      approach,
      demand,
      delay: complete
        ? approachMovements.reduce((sum, movement) => sum + movement.demand * movement.totalDelay, 0) / demand
        : null
    };
  });
  const totalControlDelay = totalDemand > 0 &&
    movements.filter((movement) => movement.demand > 0).every((movement) => movement.totalDelay !== null)
    ? movements.reduce((sum, movement) => sum + movement.demand * movement.totalDelay, 0) / totalDemand
    : null;
  return {
    cycle,
    enteredCycle,
    timingMethod,
    targetCriticalVc,
    minimumCycle,
    optimumCycle,
    lostTime,
    phaseCount,
    phases,
    yellow,
    allRed,
    hasGeometryForDisplayedGreen: allRed !== null,
    speedFps,
    crossWidth,
    vehicleLength,
    reactionTime,
    deceleration,
    grade,
    effectiveGreens,
    displayedGreens,
    movements,
    criticalFlowRatios,
    criticalFlowRatioSum,
    analysisPeriod,
    controllerFactor,
    filteringFactor,
    approachDelays,
    totalControlDelay,
    totalLevelOfService: totalControlDelay === null ? null : signalLevelOfService(totalControlDelay)
  };
}

function signalLevelOfService(delay) {
  if (delay <= 10) return "A";
  if (delay <= 20) return "B";
  if (delay <= 35) return "C";
  if (delay <= 55) return "D";
  if (delay <= 80) return "E";
  return "F";
}

function renderSignalCapacity(result) {
  const highestRatio = result.movements.reduce((highest, movement) =>
    movement.volumeCapacity !== null && movement.volumeCapacity > (highest.volumeCapacity ?? -Infinity)
      ? movement
      : highest
  );
  const movementRows = result.movements.map((movement) => `
    <tr>
      <td>${movement.movement}</td><td>${movement.phase}</td>
      <td>${formatNumber(movement.demand)}</td><td>${formatNumber(movement.saturationFlow)}</td>
      <td>${formatDecimal(movement.effectiveGreen)}</td><td>${formatNumber(movement.capacity)}</td>
      <td>${formatDecimal(movement.volumeCapacity)}</td>
      <td>${movement.uniformDelay === null ? "—" : formatDecimal(movement.uniformDelay)}</td>
      <td>${movement.randomDelay === null ? "—" : formatDecimal(movement.randomDelay)}</td>
      <td>${movement.initialQueueDelay === null ? "—" : formatDecimal(movement.initialQueueDelay)}</td>
      <td>${movement.totalDelay === null ? "—" : formatDecimal(movement.totalDelay)}</td>
      <td>${movement.levelOfService ?? "—"}</td>
    </tr>`).join("");
  const phaseRows = result.phases.map((phase, index) => `
    <tr>
      <td>Phase ${phase.phase}</td>
      <td>${result.criticalFlowRatios[index].movement || "—"}</td>
      <td>${formatDecimal(phase.criticalFlowRatio)}</td>
      <td>${formatDecimal(phase.startupLost)}</td>
      <td>${formatDecimal(phase.clearanceLost)}</td>
      <td>${formatDecimal(phase.lostTime)}</td>
      <td>${formatDecimal(result.displayedGreens[index])}</td>
      <td>${formatDecimal(result.effectiveGreens[index])}</td>
      <td>${formatDecimal(result.cycle - result.effectiveGreens[index])}</td>
    </tr>`).join("");
  const lostTimeEquations = result.phases.map((phase) =>
    `<span class="equation-line">Phase ${phase.phase}: t<sub>sl</sub> = ${phase.startupComponents.map(formatDecimal).join(" + ")} = <b>${formatDecimal(phase.startupLost)} s</b>; t<sub>cl</sub> = ${formatDecimal(phase.unusedYellow)} + ${formatDecimal(phase.allRedLost)} = <b>${formatDecimal(phase.clearanceLost)} s</b>; t<sub>L</sub> = <b>${formatDecimal(phase.lostTime)} s</b></span>`
  ).join("");
  const approachRows = result.approachDelays.map((approach) => `
    <tr>
      <td>${approach.approach}</td>
      <td>${formatNumber(approach.demand)}</td>
      <td>${approach.delay === null ? "—" : formatDecimal(approach.delay)}</td>
      <td>${approach.delay === null ? "—" : signalLevelOfService(approach.delay)}</td>
    </tr>`).join("");
  const totalDelayMetric = result.totalControlDelay === null
    ? '<div class="metric-card"><span class="metric-label">Intersection control delay / LOS</span><strong class="metric-value">More inputs needed</strong></div>'
    : `<div class="metric-card"><span class="metric-label">Intersection control delay / LOS</span><strong class="metric-value">${formatDecimal(result.totalControlDelay)} <small>sec/veh · LOS ${result.totalLevelOfService}</small></strong></div>`;
  const delayNotice = result.totalControlDelay !== null
    ? "Intersection delay is demand-weighted across movement groups."
    : "Uniform delay is shown where its equation is defined. Total control delay and LOS require T, k, I, and an entered d₃ for each movement group with demand; missing components are not treated as zero.";
  const geometryNotice = result.hasGeometryForDisplayedGreen
    ? `Geometry-derived intervals (shared by all phases): yellow Y = ${formatDecimal(result.yellow)} s; all-red AR = ${formatDecimal(result.allRed)} s. Approach speed ${formatDecimal(result.speedFps)} ft/s, crossing width ${formatDecimal(result.crossWidth)} ft, and vehicle length ${formatDecimal(result.vehicleLength)} ft.`
    : "Displayed-green conversion and geometry-derived all-red interval are unavailable until cross-street width is entered. Cycle length and effective green splits do not require geometry.";
  signalResult.innerHTML = `
    <section class="solution-block">
      <div class="result-heading"><h3>Signal timing, capacity &amp; control delay</h3><span>${formatDecimal(result.cycle)} s cycle · ${result.timingMethod}</span></div>
      <div class="metrics-grid">
        <div class="metric-card"><span class="metric-label">Critical flow ratio sum Y</span><strong class="metric-value">${formatDecimal(result.criticalFlowRatioSum)}</strong></div>
        <div class="metric-card"><span class="metric-label">Total lost time L</span><strong class="metric-value">${formatDecimal(result.lostTime)} <small>sec/cycle</small></strong></div>
        <div class="metric-card"><span class="metric-label">Highest movement v/c</span><strong class="metric-value">${formatDecimal(highestRatio.volumeCapacity)} <small>${highestRatio.movement}</small></strong></div>
        ${totalDelayMetric}
      </div>
      <p class="notice">${delayNotice}</p>
      <p class="notice">${geometryNotice}</p>
      <h4 class="steps-title">Phase timing: displayed green vs. effective green</h4>
      <div class="summary-table-wrap"><table class="summary-table">
        <thead><tr><th>Phase</th><th>Critical movement</th><th>Critical y</th><th>Startup lost tₛₗ</th><th>Clearance lost t꜀ₗ</th><th>Phase lost tL</th><th>Displayed G (s)</th><th>Effective g (s)</th><th>Effective red r (s)</th></tr></thead>
        <tbody>${phaseRows}<tr><td colspan="5"><strong>Total L</strong></td><td><strong>${formatDecimal(result.lostTime)}</strong></td><td colspan="3"></td></tr></tbody>
      </table></div>
      <h4 class="steps-title">Movement capacity, delay, and LOS</h4>
      <div class="summary-table-wrap"><table class="summary-table">
        <thead><tr><th>Movement</th><th>Phase</th><th>Demand (veh/h)</th><th>Saturation flow (veh/h)</th><th>Effective g (s)</th><th>Capacity (veh/h)</th><th>v/c</th><th>Uniform d₁</th><th>Random d₂</th><th>Initial queue d₃</th><th>Total delay d</th><th>LOS</th></tr></thead>
        <tbody>${movementRows}</tbody>
      </table></div>
      <h4 class="steps-title">Approach average control delay and LOS</h4>
      <div class="summary-table-wrap"><table class="summary-table">
        <thead><tr><th>Approach</th><th>Demand (veh/h)</th><th>Average control delay (sec/veh)</th><th>LOS</th></tr></thead>
        <tbody>${approachRows}<tr><td><strong>Intersection</strong></td><td><strong>${formatNumber(result.movements.reduce((sum, movement) => sum + movement.demand, 0))}</strong></td><td><strong>${result.totalControlDelay === null ? "—" : formatDecimal(result.totalControlDelay)}</strong></td><td><strong>${result.totalLevelOfService ?? "—"}</strong></td></tr></tbody>
      </table></div>
      <section class="whiteboard" aria-label="Signal timing equations">
        <div class="whiteboard-header"><span class="board-indicator" aria-hidden="true"></span><span class="board-heading">TIMING METHOD</span><span class="board-subtitle">${result.timingMethod}</span></div>
        <div class="whiteboard-body">
          <div class="board-known"><span class="board-label">CRITICAL MOVEMENT</span><span>${highestRatio.movement}</span><span>Y = ${formatDecimal(result.criticalFlowRatioSum)}</span><span>L = ${formatDecimal(result.lostTime)} s</span><span>C = ${formatDecimal(result.cycle)} s</span></div>
          <div class="board-equation">
            <span class="equation-line">y<sub>critical,i</sub> = max(v/s) for each phase; Y<sub>total</sub> = Σy<sub>critical,i</sub> = <b>${formatDecimal(result.criticalFlowRatioSum)}</b></span>
            ${lostTimeEquations}
            <span class="equation-line">L = Σt<sub>L,i</sub> = <b>${formatDecimal(result.lostTime)} s/cycle</b></span>
            <span class="equation-line">V = mph × 5,280/3,600 = ${formatDecimal(result.speedFps)} ft/s; Y = t<sub>r</sub> + V/[2(a + 32.2 × grade)] = <b>${formatDecimal(result.yellow)} s</b></span>
            ${result.hasGeometryForDisplayedGreen
              ? `<span class="equation-line">AR = (width + vehicle length)/V = (${formatDecimal(result.crossWidth)} + ${formatDecimal(result.vehicleLength)})/${formatDecimal(result.speedFps)} = <b>${formatDecimal(result.allRed)} s</b></span>`
              : '<span class="equation-line">Geometry-derived AR: <b>enter cross-street width to calculate</b></span>'}
            ${result.targetCriticalVc !== null
              ? `<span class="equation-line">C<sub>min</sub> = LX<sub>c</sub>/(X<sub>c</sub> − Y) = ${formatDecimal(result.lostTime)} × ${formatDecimal(result.targetCriticalVc)}/(${formatDecimal(result.targetCriticalVc)} − ${formatDecimal(result.criticalFlowRatioSum)}) = <b>${formatDecimal(result.minimumCycle)} s</b></span>`
              : ""}
            ${result.optimumCycle === null
              ? '<span class="equation-line">C<sub>opt</sub>: <b>not defined for Y ≥ 1.00</b></span>'
              : `<span class="equation-line">C<sub>opt</sub> = (1.5L + 5)/(1 − Y) = (1.5 × ${formatDecimal(result.lostTime)} + 5)/(1 − ${formatDecimal(result.criticalFlowRatioSum)}) = <b>${formatDecimal(result.optimumCycle)} s</b></span>`}
            <span class="equation-line">Effective split g<sub>i</sub> = (y<sub>i</sub>/Y)(C − L); effective red r = C − g.${result.hasGeometryForDisplayedGreen ? " Displayed green G = g − Y − AR + tL." : ""}</span>
            ${result.hasGeometryForDisplayedGreen
              ? '<span class="equation-line">Effective green g = displayed green G + yellow Y + all-red AR − phase lost time t<sub>L</sub>.</span>'
              : '<span class="equation-line">Effective green splits are calculated; displayed green requires geometry-derived yellow and all-red intervals.</span>'}
            ${highestRatio.uniformDelay === null
              ? '<span class="equation-line">Uniform delay d₁: <b>not defined because 1 − X(g/C) is not positive.</b></span>'
              : `<span class="equation-line">d₁ = 0.5C(1 − g/C)²/[1 − X(g/C)] = <b>${formatDecimal(highestRatio.uniformDelay)} sec/veh</b></span>`}
            ${highestRatio.randomDelay === null
              ? '<span class="equation-line">d₂ and d₃ are not presumed zero; provide their inputs to calculate total delay d = d₁ + d₂ + d₃ and LOS.</span>'
              : `<span class="equation-line">d₂ = 900T[(X − 1) + √((X − 1)² + 8kIX/(cT))] = <b>${formatDecimal(highestRatio.randomDelay)} sec/veh</b></span>`}
          </div>
        </div>
      </section>
    </section>`;
}

function calculatePedestrianCrossing() {
  const read = (name, label, { integer = false, min = 0 } = {}) => {
    const raw = pedestrianForm.elements.namedItem(name).value.trim();
    if (!raw) throw new Error(`Enter ${label}.`);
    const value = Number(raw);
    if (!Number.isFinite(value) || value < min || (integer && !Number.isInteger(value))) {
      throw new Error(`${label} must be ${integer ? "a whole number " : ""}greater than or equal to ${min}.`);
    }
    return value;
  };
  const length = read("crosswalkLength", "crosswalk length", { min: 0.01 });
  const width = read("crosswalkWidth", "effective crosswalk width", { min: 0.01 });
  const pedestrians = read("pedestrianCount", "pedestrian count", { integer: true });
  const walkingSpeed = read("walkingSpeed", "pedestrian walking speed", { min: 0.01 });
  const availableGreen = read("availablePedGreen", "available effective green");
  const crossingTime = length / walkingSpeed;
  const usesNarrowEquation = width <= 10;
  const requiredGreen = usesNarrowEquation
    ? 3.2 + crossingTime + 0.27 * pedestrians
    : 3.2 + crossingTime + (2.7 * pedestrians) / width;
  const adequate = availableGreen >= requiredGreen;
  pedestrianResult.innerHTML = `
    <section class="solution-block">
      <div class="metrics-grid">
        <div class="metric-card"><span class="metric-label">Crossing time L/Sₚ</span><strong class="metric-value">${formatDecimal(crossingTime)} <small>sec</small></strong></div>
        <div class="metric-card"><span class="metric-label">Required pedestrian green Gₚ</span><strong class="metric-value">${formatDecimal(requiredGreen)} <small>sec</small></strong></div>
        <div class="metric-card"><span class="metric-label">Green adequacy</span><strong class="metric-value">${adequate ? "Sufficient" : "Insufficient"}</strong></div>
      </div>
      <p class="notice">${usesNarrowEquation
        ? `Effective width ${formatDecimal(width)} ft is 10 ft or less: Gₚ = 3.2 + L/Sₚ + 0.27Nₚₑd.`
        : `Effective width ${formatDecimal(width)} ft is greater than 10 ft: Gₚ = 3.2 + L/Sₚ + 2.7Nₚₑd/Wₑ.`}
        Available effective green is ${formatDecimal(availableGreen)} s; ${adequate ? "it meets" : "it does not meet"} the required ${formatDecimal(requiredGreen)} s.</p>
    </section>`;
}

renderSignalMovementInputs();
updateSignalPhaseRows();
signalForm.elements.namedItem("phaseCount").addEventListener("change", () => {
  updateSignalPhaseRows();
  signalResult.innerHTML = "";
});
signalForm.querySelectorAll("input, select").forEach((input) => {
  input.addEventListener("input", () => { signalResult.innerHTML = ""; });
  input.addEventListener("change", () => { signalResult.innerHTML = ""; });
});
signalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    renderSignalCapacity(parseSignalInputs());
  } catch (error) {
    signalResult.innerHTML = `<div class="result-error" role="alert">${error.message}</div>`;
  }
});
signalForm.addEventListener("reset", () => {
  signalResult.innerHTML = "";
  setTimeout(() => {
    updateSignalPhaseRows();
    signalMovements.querySelectorAll(".signal-input-row").forEach(updateSignalHeadway);
  }, 0);
});

pedestrianForm.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    calculatePedestrianCrossing();
  } catch (error) {
    pedestrianResult.innerHTML = `<div class="result-error" role="alert">${error.message}</div>`;
  }
});
pedestrianForm.addEventListener("input", () => { pedestrianResult.innerHTML = ""; });
pedestrianForm.addEventListener("change", () => { pedestrianResult.innerHTML = ""; });
pedestrianForm.addEventListener("reset", () => { pedestrianResult.innerHTML = ""; });

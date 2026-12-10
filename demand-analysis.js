"use strict";

const byId = (id) => document.getElementById(id);
const shareTolerance = 1e-6;

function format(value, digits = 2) {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0
  }).format(value);
}

function formatSpeed(value) {
  return format(Math.min(100, Math.round(value / 5) * 5));
}

document.querySelectorAll("[data-speed-input]").forEach((input) => {
  const error = document.createElement("small");
  error.className = "speed-error";
  error.setAttribute("role", "alert");
  error.hidden = true;
  input.closest(".field").append(error);
  input.setAttribute("aria-describedby", error.id = `speed-error-${input.id}`);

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
    if (Number(nextValue) > 100) {
      event.preventDefault();
      setError("Speed cannot exceed 100 mph.");
    }
  });
  input.addEventListener("input", () => {
    if (input.value === "") {
      input.dataset.lastValid = "";
      setError("");
      return;
    }
    const value = Number(input.value);
    if (Number.isFinite(value) && value > 100) {
      input.value = input.dataset.lastValid;
      setError("Speed cannot exceed 100 mph.");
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

function number(id, label, options = {}) {
  const raw = byId(id).value.trim();
  if (raw === "") throw new Error(`Enter ${label}.`);
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`${label} must be a finite number.`);
  if (options.integer && !Number.isInteger(value)) {
    throw new Error(`${label} must be a whole number.`);
  }
  if (options.min !== undefined && value < options.min) {
    throw new Error(`${label} must be at least ${options.min}.`);
  }
  if (options.max !== undefined && value > options.max) {
    throw new Error(`${label} must be no more than ${options.max}.`);
  }
  if (options.interval !== undefined && value % options.interval !== 0) {
    throw new Error(`${label} must be entered in ${options.interval} mph increments.`);
  }
  return value;
}

function vector(text, label) {
  const values = text.split(",").map((part) => part.trim()).filter(Boolean).map(Number);
  if (values.length === 0 || values.some((value) => !Number.isFinite(value))) {
    throw new Error(`${label} must contain comma-separated finite numbers.`);
  }
  if (values.some((value) => value < 0)) throw new Error(`${label} cannot contain negative values.`);
  return values;
}

function matrix(text, label) {
  const rows = text.trim().split(/\n|;/).map((row) =>
    row.split(",").map((part) => part.trim()).filter(Boolean).map(Number)
  ).filter((row) => row.length > 0);
  if (rows.length === 0 || rows.some((row) => row.some((value) => !Number.isFinite(value) || value < 0))) {
    throw new Error(`${label} must contain rows of comma-separated, nonnegative finite numbers.`);
  }
  const width = rows[0].length;
  if (rows.some((row) => row.length !== width)) throw new Error(`${label} must be rectangular.`);
  return rows;
}

function writeResult(id, message, isError = false) {
  const output = byId(id);
  output.textContent = message;
  output.classList.toggle("is-error", isError);
}

function bindForm(formId, resultId, calculate) {
  const form = byId(formId);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      writeResult(resultId, calculate());
    } catch (error) {
      writeResult(resultId, error instanceof Error ? error.message : "The calculation failed.", true);
    }
  });
  form.addEventListener("input", () => writeResult(resultId, ""));
  form.addEventListener("change", () => writeResult(resultId, ""));
}

function tripGeneration() {
  const households = number("households", "the household count", { min: 0 });
  const rows = [...document.querySelectorAll("#generation-form tbody tr")];
  const groups = rows.map((row) => {
    const read = (key) => {
      const input = row.querySelector(`[data-key="${key}"]`);
      const value = Number(input.value);
      if (!input.value.trim() || !Number.isFinite(value) || value < 0 || value > 1 && key.includes("Share")) {
        throw new Error(`${row.dataset.income} group shares must be between 0 and 1; rates must be nonnegative.`);
      }
      return value;
    };
    const incomeShare = read("incomeShare");
    const shares = [read("share0"), read("share1"), read("share2")];
    const rates = [read("rate0"), read("rate1"), read("rate2")];
    if (Math.abs(shares.reduce((sum, value) => sum + value, 0) - 1) > shareTolerance) {
      throw new Error(`${row.dataset.income} group's auto-ownership shares must sum to 1.`);
    }
    return { name: row.dataset.income, incomeShare, shares, rates };
  });
  if (Math.abs(groups.reduce((sum, group) => sum + group.incomeShare, 0) - 1) > shareTolerance) {
    throw new Error("Income-group shares must sum to 1.");
  }
  const expectedRate = groups.reduce((sum, group) =>
    sum + group.incomeShare * group.shares.reduce((rowSum, share, index) => rowSum + share * group.rates[index], 0), 0);
  return [
    `Expected rate = Σᵢ Pᵢ × Σⱼ(Pⱼ|ᵢ × Rᵢⱼ) = ${format(expectedRate)} trips/household`,
    `Estimated trips = ${format(households)} × ${format(expectedRate)} = ${format(households * expectedRate)} trips per analysis period`
  ].join("\n");
}

function tripDistribution() {
  const productions = vector(byId("productions").value, "Productions");
  const attractions = vector(byId("attractions").value, "Attractions");
  const friction = matrix(byId("friction").value, "Friction factors");
  const rows = productions.length;
  const columns = attractions.length;
  if (friction.length !== rows || friction.some((row) => row.length !== columns)) {
    throw new Error("The friction matrix dimensions must match the production and attraction vectors.");
  }
  const adjustmentText = byId("adjustment").value.trim();
  const adjustment = adjustmentText
    ? matrix(adjustmentText, "Adjustment factors")
    : Array.from({ length: rows }, () => Array(columns).fill(1));
  if (adjustment.length !== rows || adjustment.some((row) => row.length !== columns)) {
    throw new Error("The adjustment matrix dimensions must match the friction matrix.");
  }
  const totalProductions = productions.reduce((sum, value) => sum + value, 0);
  const totalAttractions = attractions.reduce((sum, value) => sum + value, 0);
  if (totalProductions === 0) throw new Error("Total productions must be greater than zero.");
  if (totalAttractions === 0) throw new Error("Total attractions must be greater than zero.");
  const method = byId("distribution-method").value;
  const targets = attractions.map((value) => value * totalProductions / totalAttractions);
  const seed = friction.map((row, i) => row.map((factor, j) => factor * adjustment[i][j]));
  let trips;

  if (method === "production") {
    trips = productions.map((production, i) => {
      const weighted = seed[i].map((factor, j) => factor * targets[j]);
      const denominator = weighted.reduce((sum, value) => sum + value, 0);
      if (production > 0 && denominator === 0) {
        throw new Error(`Origin ${i + 1} has productions but no positive destination weights.`);
      }
      return denominator === 0 ? weighted.map(() => 0) : weighted.map((value) => production * value / denominator);
    });
  } else {
    trips = seed.map((row) => row.map((value) => value));
    for (let i = 0; i < rows; i += 1) {
      if (productions[i] > 0 && trips[i].reduce((sum, value) => sum + value, 0) === 0) {
        throw new Error(`Origin ${i + 1} has productions but no positive friction/adjustment factors.`);
      }
    }
    for (let j = 0; j < columns; j += 1) {
      if (targets[j] > 0 && trips.reduce((sum, row) => sum + row[j], 0) === 0) {
        throw new Error(`Destination ${j + 1} has attractions but no positive friction/adjustment factors.`);
      }
    }
    const tolerance = 1e-8 * Math.max(1, totalProductions);
    let converged = false;
    for (let iteration = 1; iteration <= 1000; iteration += 1) {
      for (let i = 0; i < rows; i += 1) {
        const sum = trips[i].reduce((total, value) => total + value, 0);
        const factor = sum === 0 ? 0 : productions[i] / sum;
        trips[i] = trips[i].map((value) => value * factor);
      }
      for (let j = 0; j < columns; j += 1) {
        const sum = trips.reduce((total, row) => total + row[j], 0);
        const factor = sum === 0 ? 0 : targets[j] / sum;
        for (let i = 0; i < rows; i += 1) trips[i][j] *= factor;
      }
      const rowError = Math.max(...trips.map((row, i) =>
        Math.abs(row.reduce((sum, value) => sum + value, 0) - productions[i])));
      const columnError = Math.max(...targets.map((target, j) =>
        Math.abs(trips.reduce((sum, row) => sum + row[j], 0) - target)));
      if (Math.max(rowError, columnError) <= tolerance) {
        converged = true;
        break;
      }
    }
    if (!converged) throw new Error("Double-constrained balancing did not converge. Check the factor matrices and targets.");
  }

  const columnTotals = attractions.map((_, j) => trips.reduce((sum, row) => sum + row[j], 0));
  const rowLines = trips.map((row, i) =>
    `Origin ${i + 1}: ${row.map((value) => format(value)).join(" | ")}  (total ${format(row.reduce((sum, value) => sum + value, 0))})`);
  const summary = method === "double"
    ? `Double constrained; attractions were scaled to ${format(totalProductions)} total trips.`
    : "Production constrained; destination totals are model results.";
  return [
    summary,
    `OD matrix (trips per analysis period; columns are destinations):`,
    ...rowLines,
    `Destination totals: ${columnTotals.map(format).join(" | ")}`
  ].join("\n");
}

function modeChoice() {
  const totalTrips = number("mode-trips", "total trips", { min: 0 });
  const betaTime = number("beta-time", "the time coefficient");
  const betaCost = number("beta-cost", "the cost coefficient");
  const betaWait = number("beta-wait", "the wait coefficient");
  const betaWalk = number("beta-walk", "the walk coefficient");
  const modes = [...document.querySelectorAll("#mode-form tbody tr")].map((row) => {
    const fields = [...row.querySelectorAll("input")].map((input) => Number(input.value));
    if (fields.some((value) => !Number.isFinite(value))) throw new Error(`Enter finite values for ${row.dataset.mode}.`);
    if (fields.slice(1).some((value) => value < 0)) throw new Error(`${row.dataset.mode} travel attributes cannot be negative.`);
    const [constant, time, cost, wait, walk] = fields;
    const utility = constant + betaTime * time + betaCost * cost + betaWait * wait + betaWalk * walk;
    return { name: row.dataset.mode, utility };
  });
  const maximumUtility = Math.max(...modes.map((mode) => mode.utility));
  const exponentials = modes.map((mode) => Math.exp(mode.utility - maximumUtility));
  const denominator = exponentials.reduce((sum, value) => sum + value, 0);
  return modes.map((mode, index) => {
    const probability = exponentials[index] / denominator;
    return `${mode.name}: U = ${format(mode.utility, 3)}, share = ${format(probability * 100, 1)}%, trips = ${format(probability * totalTrips)}`;
  }).join("\n");
}

function bprTime(t0, volume, capacity, alpha, beta) {
  return t0 * (1 + alpha * Math.pow(volume / capacity, beta));
}

function bprLink() {
  const unknown = byId("bpr-unknown").value;
  let t0 = number("bpr-t0", "free-flow time", { min: 0 });
  let volume = number("bpr-volume", "volume", { min: 0 });
  let capacity = number("bpr-capacity", "capacity", { min: 0 });
  let time = number("bpr-time", "travel time", { min: 0 });
  const alpha = number("bpr-alpha", "alpha", { min: 0 });
  const beta = number("bpr-beta", "beta", { min: 0 });

  if (unknown === "time") {
    if (t0 <= 0 || capacity <= 0 || beta <= 0) throw new Error("Free-flow time, capacity, and beta must be greater than zero.");
    time = bprTime(t0, volume, capacity, alpha, beta);
  } else {
    if (alpha <= 0 || beta <= 0) throw new Error("Alpha and beta must be greater than zero to solve an inverse BPR value.");
    if (unknown === "freeflow") {
      if (capacity <= 0) throw new Error("Capacity must be greater than zero.");
      const factor = 1 + alpha * Math.pow(volume / capacity, beta);
      if (factor === 0) throw new Error("The entered values do not produce a finite free-flow time.");
      t0 = time / factor;
    } else {
      if (t0 <= 0) throw new Error("Free-flow time must be greater than zero.");
      const ratio = time / t0 - 1;
      if (ratio < 0) throw new Error("Travel time cannot be below free-flow time under the BPR model.");
      if (ratio === 0) throw new Error("At free-flow time, volume or capacity cannot be uniquely determined.");
      const congestionRatio = Math.pow(ratio / alpha, 1 / beta);
      if (unknown === "volume") {
        if (capacity <= 0) throw new Error("Capacity must be greater than zero.");
        volume = capacity * congestionRatio;
      } else {
        if (volume <= 0) throw new Error("Volume must be greater than zero to solve for capacity.");
        capacity = volume / congestionRatio;
      }
    }
  }
  if (![t0, volume, capacity, time].every(Number.isFinite)) throw new Error("The result is outside the finite numeric range.");
  return `BPR relationship: t = t₀[1 + α(v/c)ᵝ]\nFree-flow time t₀ = ${format(t0)} min\nVolume v = ${format(volume)} veh/h\nCapacity c = ${format(capacity)} veh/h\nTravel time t = ${format(time)} min\nVolume/capacity = ${format(volume / capacity)}`;
}

function routeAssignment() {
  const demand = number("route-demand", "total route demand", { min: 0 });
  const timeA = number("route-a-time", "Route A free-flow time", { min: 0 });
  const capacityA = number("route-a-capacity", "Route A capacity", { min: 0 });
  const timeB = number("route-b-time", "Route B free-flow time", { min: 0 });
  const capacityB = number("route-b-capacity", "Route B capacity", { min: 0 });
  const alpha = number("route-alpha", "alpha", { min: 0 });
  const beta = number("route-beta", "beta", { min: 0 });
  if (timeA <= 0 || timeB <= 0 || capacityA <= 0 || capacityB <= 0) {
    throw new Error("Route free-flow times and capacities must be greater than zero.");
  }
  const method = byId("route-method").value;
  let flowA;
  if (method === "aon") {
    flowA = timeA <= timeB ? demand : 0;
  } else {
    if (alpha <= 0 || beta <= 0) throw new Error("Alpha and beta must be greater than zero for user-equilibrium assignment.");
    const difference = (flow) =>
      bprTime(timeA, flow, capacityA, alpha, beta) -
      bprTime(timeB, demand - flow, capacityB, alpha, beta);
    if (difference(0) >= 0) {
      flowA = 0;
    } else if (difference(demand) <= 0) {
      flowA = demand;
    } else {
      let low = 0;
      let high = demand;
      for (let iteration = 0; iteration < 100; iteration += 1) {
        const middle = (low + high) / 2;
        if (difference(middle) < 0) low = middle;
        else high = middle;
      }
      flowA = (low + high) / 2;
    }
  }
  const flowB = demand - flowA;
  const actualTimeA = bprTime(timeA, flowA, capacityA, alpha, beta);
  const actualTimeB = bprTime(timeB, flowB, capacityB, alpha, beta);
  return [
    `Assignment method: ${method === "ue" ? "User equilibrium" : "All-or-nothing by free-flow time"}`,
    `Route A: ${format(flowA)} veh/h; travel time ${format(actualTimeA)} min`,
    `Route B: ${format(flowB)} veh/h; travel time ${format(actualTimeB)} min`,
    `Total assigned: ${format(flowA + flowB)} veh/h`,
    method === "ue" && flowA > 1e-6 && flowB > 1e-6
      ? `Equilibrium check: route travel times differ by ${format(Math.abs(actualTimeA - actualTimeB), 4)} min.`
      : "If only one route is used, it is the lower-cost route at the resulting assignment."
  ].join("\n");
}

function basicFlow() {
  const unknown = byId("basic-flow-unknown").value;
  let flow = number("basic-q", "flow", { min: 0 });
  let speed = number("basic-u", "speed", { min: 0, max: 100, interval: 5 });
  let density = number("basic-k", "density", { min: 0 });
  if (unknown === "q") {
    if (speed <= 0 || density <= 0) throw new Error("Speed and density must be greater than zero to solve for flow.");
    flow = speed * density;
  } else if (unknown === "u") {
    if (density <= 0) throw new Error("Density must be greater than zero to solve for speed.");
    speed = flow / density;
  } else {
    if (speed <= 0) throw new Error("Speed must be greater than zero to solve for density.");
    density = flow / speed;
  }
  return `q = u × k\nFlow q = ${format(flow)} veh/h\nSpeed u = ${formatSpeed(speed)} mph\nDensity k = ${format(density)} veh/mi`;
}

function greenshields() {
  const freeFlowSpeed = number("greenshields-uf", "free-flow speed", { min: 0, max: 100, interval: 5 });
  const jamDensity = number("greenshields-kj", "jam density", { min: 0 });
  const flow = number("greenshields-q", "observed flow", { min: 0 });
  if (freeFlowSpeed <= 0 || jamDensity <= 0) throw new Error("Free-flow speed and jam density must be greater than zero.");
  const capacity = freeFlowSpeed * jamDensity / 4;
  if (flow > capacity + 1e-9 * Math.max(1, capacity)) {
    throw new Error(`Observed flow exceeds Greenshields capacity (${format(capacity)} veh/h).`);
  }
  const discriminant = Math.max(0, 1 - flow / capacity);
  const lowDensity = jamDensity * (1 - Math.sqrt(discriminant)) / 2;
  const highDensity = jamDensity * (1 + Math.sqrt(discriminant)) / 2;
  const lowSpeed = freeFlowSpeed * (1 - lowDensity / jamDensity);
  const highSpeed = freeFlowSpeed * (1 - highDensity / jamDensity);
  return [
    `Capacity qₘₐₓ = u_f × k_j / 4 = ${format(capacity)} veh/h`,
    `Free-flow branch: k = ${format(lowDensity)} veh/mi; u = ${formatSpeed(lowSpeed)} mph`,
    `Congested branch: k = ${format(highDensity)} veh/mi; u = ${formatSpeed(highSpeed)} mph`,
    Math.abs(lowDensity - highDensity) < 1e-8 ? "At capacity, the two density branches coincide." : "Both density branches satisfy the entered flow under Greenshields."
  ].join("\n");
}

function headwaySpacing() {
  const headway = number("headway-seconds", "time headway", { min: 0 });
  const spacing = number("spacing-feet", "vehicle spacing", { min: 0 });
  if (headway <= 0 || spacing <= 0) throw new Error("Headway and spacing must be greater than zero.");
  const flow = 3600 / headway;
  const density = 5280 / spacing;
  const speed = flow / density;
  return `Flow q = 3,600 / h = ${format(flow)} veh/h\nDensity k = 5,280 / s = ${format(density)} veh/mi\nSpeed u = q / k = ${formatSpeed(speed)} mph`;
}

function forecastDemand() {
  const base = number("base-demand", "current demand", { min: 0 });
  const rate = number("growth-rate", "annual growth rate") / 100;
  const years = number("forecast-years", "forecast years", { min: 0, max: 100, integer: true });
  const model = byId("growth-model").value;
  if (model === "compound" && rate <= -1) throw new Error("Compound annual growth must be greater than -100%.");
  const rows = [];
  for (let year = 0; year <= years; year += 1) {
    const demand = model === "compound"
      ? base * Math.pow(1 + rate, year)
      : base * (1 + rate * year);
    if (!Number.isFinite(demand) || demand < 0) throw new Error("The forecast produces a negative or non-finite demand.");
    rows.push(`Year ${year}: ${format(demand)}`);
  }
  return `${model === "compound" ? "Compound" : "Linear"} growth; final demand = ${rows[rows.length - 1].split(": ")[1]}\n${rows.join("\n")}`;
}

function designDemand() {
  const aadt = number("design-aadt", "AADT", { min: 0 });
  const kFactor = number("design-k", "K factor", { min: 0, max: 1 });
  const direction = number("design-d", "directional factor", { min: 0, max: 1 });
  const hourly = number("design-volume", "hourly volume", { min: 0 });
  const peak15 = number("design-peak15", "peak 15-minute volume", { min: 0 });
  const occupancy = number("design-occupancy", "average vehicle occupancy", { min: 0 });
  const dhv = aadt * kFactor;
  const ddhv = dhv * direction;
  const phf = peak15 === 0 ? null : hourly / (4 * peak15);
  return [
    `Design hour volume DHV = AADT × K = ${format(aadt)} × ${format(kFactor)} = ${format(dhv)} veh/h`,
    `Directional design hour volume DDHV = DHV × D = ${format(dhv)} × ${format(direction)} = ${format(ddhv)} veh/h`,
    `Peak 15-minute flow rate = 4 × V₁₅ = ${format(4 * peak15)} veh/h`,
    `Peak-hour factor PHF = V / (4 × V₁₅) = ${phf === null ? "undefined (V₁₅ is zero)" : format(phf)}`,
    `Person demand at the design-hour volume = DDHV × occupancy = ${format(ddhv * occupancy)} persons/h`,
    phf !== null && phf > 1 ? "Note: PHF exceeds 1.00; verify that hourly and 15-minute volumes use consistent definitions." : ""
  ].filter(Boolean).join("\n");
}

function levelOfService(delay) {
  if (delay <= 10) return "A";
  if (delay <= 20) return "B";
  if (delay <= 35) return "C";
  if (delay <= 55) return "D";
  if (delay <= 80) return "E";
  return "F";
}

function intersectionCapacity() {
  const volume = number("intersection-volume", "demand", { min: 0 });
  const lanes = number("intersection-lanes", "number of lanes", { min: 1, integer: true });
  const headway = number("intersection-headway", "saturation headway", { min: 0 });
  const cycle = number("intersection-cycle", "cycle length", { min: 0 });
  const displayedGreen = number("intersection-green", "displayed green", { min: 0 });
  const yellow = number("intersection-yellow", "yellow interval", { min: 0 });
  const allRed = number("intersection-red", "all-red interval", { min: 0 });
  const startupLost = number("intersection-lost-start", "startup lost time", { min: 0 });
  const clearanceLost = number("intersection-lost-clear", "clearance lost time", { min: 0 });
  if (headway <= 0 || cycle <= 0) throw new Error("Saturation headway and cycle length must be greater than zero.");
  const effectiveGreen = displayedGreen + yellow + allRed - startupLost - clearanceLost;
  if (effectiveGreen <= 0) throw new Error("Effective green must be greater than zero after lost time.");
  if (effectiveGreen > cycle) throw new Error("Effective green cannot exceed the cycle length.");
  const saturationFlow = 3600 / headway;
  const capacity = lanes * saturationFlow * effectiveGreen / cycle;
  const volumeCapacity = volume / capacity;
  const greenRatio = effectiveGreen / cycle;
  const denominator = 1 - Math.min(volumeCapacity, 1) * greenRatio;
  if (denominator <= 0) throw new Error("Uniform delay is undefined for these inputs because its denominator is not positive.");
  const delay = 0.5 * cycle * Math.pow(1 - greenRatio, 2) / denominator;
  return [
    `Saturation flow s = 3,600 / hₛ = ${format(saturationFlow)} veh/h/lane`,
    `Effective green g = G + Y + R − l₁ − l₂ = ${format(effectiveGreen)} sec`,
    `Lane-group capacity c = N × s × (g/C) = ${format(capacity)} veh/h`,
    `Volume/capacity X = v/c = ${format(volumeCapacity)}`,
    `Uniform delay d₁ = ${format(delay)} sec/veh`,
    `Delay-based level of service = ${levelOfService(delay)}`,
    volumeCapacity > 1 ? "Demand exceeds estimated capacity; this uniform-delay component does not represent the full oversaturated control delay." : ""
  ].filter(Boolean).join("\n");
}

bindForm("generation-form", "generation-result", tripGeneration);
bindForm("distribution-form", "distribution-result", tripDistribution);
bindForm("mode-form", "mode-result", modeChoice);
bindForm("bpr-form", "bpr-result", bprLink);
bindForm("route-form", "route-result", routeAssignment);
bindForm("basic-flow-form", "basic-flow-result", basicFlow);
bindForm("greenshields-form", "greenshields-result", greenshields);
bindForm("headway-form", "headway-result", headwaySpacing);
bindForm("forecast-form", "forecast-result", forecastDemand);
bindForm("design-form", "design-result", designDemand);
bindForm("intersection-form", "intersection-result", intersectionCapacity);

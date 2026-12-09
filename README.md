# CV-3100-Final-Project

## Flowline

A dependency-free transportation engineering calculator for Greenshields
traffic flow, deterministic D/D/1 queues, and signal movement capacity.
The separate travel-demand page adds trip generation, distribution, mode
choice, traffic assignment, flow theory, demand forecasting, and intersection
capacity analysis.

### Run locally

Open `index.html` in a modern browser. No build step or package installation is
required.
Open `demand-analysis.html` directly or use the Travel demand analysis link on
the main page for the additional calculators.

### Calculators

- **Linear traffic flow:** enter known speed, flow, density, critical values,
  capacity, free-flow speed, or jam density. The solver derives values whenever
  the equations provide enough information. Given flow, free-flow speed, and
  jam density, it reports both density branches when they are distinct.
- **D/D/1 queue:** enter contiguous, piecewise-constant arrival and service
  rates over an analysis period. The calculator reports cumulative arrivals
  and actual departures, queue lengths, maximum queue, total and average delay,
  and queue-clearance information.
- **Signal movement capacity:** analyze all 12 left, through, and right
  movements across the north, south, east, and west approaches. Assign movements
  to one of up to five phases. Enter each phase's four start-up lost-time
  components, unused yellow time, and all-red lost time; the calculator sums
  phase and cycle lost time. Optionally enter a cycle and displayed greens, or
  let it derive Webster optimum timing or a minimum cycle for a target critical
  v/c ratio. Crossing geometry is only needed to convert displayed greens to
  effective greens.
  It calculates effective green separately from displayed green, estimates
  yellow and all-red intervals from approach speed and intersection geometry,
  and reports capacities and v/c ratios.
- **Signal delay and LOS:** calculates uniform delay and, when analysis period,
  controller and upstream factors, and initial-queue delays are provided,
  total control delay, demand-weighted intersection delay, and LOS. Missing
  random or initial-queue delay inputs are not treated as zero.
- **Pedestrian crossing:** selects the course equation for crosswalks of 10 ft
  or less versus greater than 10 ft, computes required pedestrian green, and
  checks it against available effective green.
- Each calculator includes a whiteboard-style worked solution with known
  values, selected equations, substitutions, and results.

Traffic units can be switched between mph/vehicles per mile and km/h/vehicles
per kilometer. Queue times can be switched between hours and minutes; entered
values are converted when changing units. Queue calculations use fluid
deterministic rates, assume an initially empty queue, and integrate the exact
piecewise-linear queue profile.

Traffic and queue calculator inputs must be whole numbers. Calculations retain
precision internally. Signal movement phase assignments are user-defined; the
calculator does not check phase conflicts. Approach speed and crossing geometry
are shared across phases, and saturation flow remains a user-entered movement
input.

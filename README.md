# CV-3100-Final-Project

## Flowline

A dependency-free transportation engineering calculator for Greenshields
traffic flow, deterministic D/D/1 queues, and signal movement capacity.

### Run locally

Open `index.html` in a modern browser. No build step or package installation is
required.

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
  to one of up to five phases and calculate saturation headway, movement
  capacity, and volume-to-capacity ratio from demand, saturation flow, phase
  effective green, and cycle length.
- Each calculator includes a whiteboard-style worked solution with known
  values, selected equations, substitutions, and results.

Traffic units can be switched between mph/vehicles per mile and km/h/vehicles
per kilometer. Queue times can be switched between hours and minutes; entered
values are converted when changing units. Queue calculations use fluid
deterministic rates, assume an initially empty queue, and integrate the exact
piecewise-linear queue profile.

Inputs must be whole numbers. Converted traffic-unit inputs and traffic/queue
answers are rounded to the nearest whole number; signal headways and
volume-to-capacity ratios are shown to two decimal places. Calculations retain
precision internally. Signal capacity assumes entered effective green times
already account for lost time, and movement phase assignments are user-defined;
the calculator does not check phase conflicts.

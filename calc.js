const currentX = document.querySelector(".current_int_X");
const currentY = document.querySelector(".current_int_Y");
const currentZ = document.querySelector(".current_int_Z");
const additionalY = 20;
const designatedX = document.querySelector(".designated_int_X");
const designatedY = document.querySelector(".designated_int_Y");
const designatedZ = document.querySelector(".designated_int_Z");
const buttonCalc = document.querySelector(".button_calc");

// Physics constants
const g = new Decimal("25");
const v0 = new Decimal("360");
const pi = Decimal.acos(-1);
const step = new Decimal("0.125");
const gPerTick = g.div(20);
const drag = new Decimal("0.99");
const maxRangePitch = new Decimal("35"); // Max range angle set to 35°

// Helper: Runs the exact tick simulation for any given pitch angle (in degrees)
function simulateDistance(pitchDeg, startY, targetY) {
  const rad = pitchDeg.times(pi).div(180);
  let vy = v0.times(Decimal.sin(rad));
  let vx = v0.times(Decimal.cos(rad));

  let yPos = startY;
  let dist = new Decimal(0);
  let ticks = 0;

  while (yPos.greaterThan(targetY) || vy.greaterThan(0)) {
    ticks++;
    yPos = yPos.plus(vy.div(20));
    dist = dist.plus(vx.div(20));

    vy = vy.minus(gPerTick);
    vx = vx.times(drag);

    if (ticks > 10000) break;
  }

  return { distance: dist, ticks: ticks };
}

buttonCalc.addEventListener("click", () => {
  // 1. Height and 2D ground deltas
  const actualY = new Decimal(currentY.value).plus(additionalY);
  const targetY = new Decimal(designatedY.value);
  const h = actualY.minus(targetY);

  const deltaX = new Decimal(designatedX.value).minus(currentX.value);
  const deltaZ = new Decimal(designatedZ.value).minus(currentZ.value);
  const targetDistance = deltaX.pow(2).plus(deltaZ.pow(2)).sqrt();

  // 2. Vertical ceiling check
  const v0Squared = v0.pow(2);
  const ghOverV02 = g.times(h).div(v0Squared);
  const insideSqrt = new Decimal(1).plus(ghOverV02).times(2);

  if (insideSqrt.lessThanOrEqualTo(1)) {
    console.log("Target is too high to reach! Move closer or lower the target.");
    return;
  }

  // 3. Simulate max range at 35°
  const maxSim = simulateDistance(maxRangePitch, actualY, targetY);

  // 4. Range check against 35° max range
  if (maxSim.distance.lessThan(targetDistance)) {
    const shortfall = targetDistance.minus(maxSim.distance).ceil();
    console.log("Target Distance:", targetDistance.toFixed(2), "blocks");
    console.log(`Max Cannon Range (at ${maxRangePitch.toString()}°): ${maxSim.distance.toFixed(2)} blocks`);
    console.log(`The distance is too big! You need to get at least ${shortfall.toString()} blocks closer to the target.`);
    return;
  }

  // 5A. Solve for Low-Arc (Direct) Pitch (below or equal to 35°)
  const minSearchAngle = h.greaterThan(0) ? new Decimal("-89.875") : new Decimal("0");
  let lowPitch = maxRangePitch;
  let lowError = maxSim.distance.minus(targetDistance).abs();
  let lowSim = maxSim;

  for (
    let testAngle = minSearchAngle;
    testAngle.lessThanOrEqualTo(maxRangePitch);
    testAngle = testAngle.plus(step)
  ) {
    const sim = simulateDistance(testAngle, actualY, targetY);
    const error = sim.distance.minus(targetDistance).abs();

    if (error.lessThan(lowError)) {
      smallestError = error;
      lowError = error;
      lowPitch = testAngle;
      lowSim = sim;
    }
  }

  // 5B. Solve for High-Arc (Mortar) Pitch (above or equal to 35°)
  let highPitch = maxRangePitch;
  let highError = maxSim.distance.minus(targetDistance).abs();
  let highSim = maxSim;

  for (
    let testAngle = maxRangePitch;
    testAngle.lessThanOrEqualTo("89.875");
    testAngle = testAngle.plus(step)
  ) {
    const sim = simulateDistance(testAngle, actualY, targetY);
    const error = sim.distance.minus(targetDistance).abs();

    if (error.lessThan(highError)) {
      highError = error;
      highPitch = new Decimal("90").minus(testAngle);
      highSim = sim;
    }
  }

  // 6. Ship Heading (North vs. South) & Cannon Yaw Rotation
  let shipHeading = "";
  let rotateDirection = "";

  const absX = deltaX.abs();
  const absZ = deltaZ.abs();
  const rawYawDeg = Decimal.atan2(absX, absZ).times(180).div(pi);
  const snappedYaw = rawYawDeg.div(step).round().times(step);

  const f3YawRaw = Decimal.atan2(deltaX.neg(), deltaZ).times(180).div(pi);
  const f3Yaw = f3YawRaw.div(step).round().times(step);
  let outputP = document.querySelector(".results p");

  if (deltaZ.lessThan(0)) {
    shipHeading = "North (-Z)";
    if (deltaX.greaterThan(0)) rotateDirection = "Right (East)";
    else if (deltaX.lessThan(0)) rotateDirection = "Left (West)";
    else rotateDirection = "Straight Ahead (0°)";
  } else if (deltaZ.greaterThan(0)) {
    shipHeading = "South (+Z)";
    if (deltaX.lessThan(0)) rotateDirection = "Right (West)";
    else if (deltaX.greaterThan(0)) rotateDirection = "Left (East)";
    else rotateDirection = "Straight Ahead (0°)";
  } else {
    shipHeading = "North (-Z) or South (+Z) [Target is due East/West]";
    rotateDirection = deltaX.greaterThan(0) ? "East (+X)" : "West (-X)";
  }

  // 7. Output Final Firing Solution
  console.log("--- FIRING SOLUTION ---");
  console.log(`Target Distance: ${targetDistance.toFixed(2)} blocks (Max at 35°: ${maxSim.distance.toFixed(2)} blocks)`);
  console.log(`Option A (Flat Direct <= 35°): ${lowPitch.toString()}° -> Lands at ${lowSim.distance.toFixed(2)} blocks (${lowSim.ticks} ticks)`);
  console.log(`Option B (High Mortar >= 35°): ${highPitch.toString()}° -> Lands at ${highSim.distance.toFixed(2)} blocks (${highSim.ticks} ticks)`);
  console.log(`Ship Should Face: ${shipHeading}`);
  console.log(`Rotate Cannons: ${snappedYaw.toString()}° ${rotateDirection} (F3 Yaw: ${f3Yaw.toString()}°)`);
  outputP.innerHTML = `
    <br>
    <br>
    --- FIRING SOLUTION ---<br>
    <br>
    <br>
    Target Distance: ${targetDistance.toFixed(2)} blocks <br>(Max at 35°: ${maxSim.distance.toFixed(2)} blocks)<br>
    <br>
    Option B (High Mortar >= 35°):  (${highPitch.toString()}°) <br> |  <br> Blocks(1): ${highPitch.floor()} <br> Blocks(0.125): ${new Decimal(highPitch).minus(highPitch.floor()).dividedBy(0.125)} <br> | <br> Lands at ${highSim.distance.toFixed(2)} blocks (${highSim.ticks} ticks)<br>
    <br>
    Ship Should Face: <br> ${shipHeading}<br>
    <br>
    Rotate Cannons: <br> ${snappedYaw.toString()}° ${rotateDirection} <br> | <br> Blocks(1): ${snappedYaw.floor()} <br> Blocks(0.125): ${new Decimal(snappedYaw).minus(snappedYaw.floor()).dividedBy(0.125)} <br> | <br> (F3 Yaw: ${f3Yaw.toString()}°)
  `;
});
/** Preliminary prototype numbers. Not released for fabrication. */

export const M = {
  axisY: 1.06,
  drumR: 0.49,
  drumL: 1.5,
  shell: 0.005,
  ringR: 0.515,
  ringW: 0.046,
  ringX: 0.4,
  rollerR: 0.06,
  rollerAng: (35 * Math.PI) / 180,
  frameX0: -1.15,
  frameX1: 1.15,
  railZ: 0.58,
  railY: 0.32,
  rail: 0.06,
  sprocketX: -0.8,
  driveDrop: 0.56,
  sprocketR: 0.3,
  pinionR: 0.05,
  housingX: 1.08,
  housingZ: 0.66,
  housingY0: 0.44,
  housingY1: 1.6,
  bioZ: -0.86,
} as const;

export type PartId =
  | "frame"
  | "drum"
  | "flights"
  | "support"
  | "drive"
  | "inlet"
  | "discharge"
  | "vent"
  | "housing"
  | "controls";

export type PanelMode = "solid" | "ghost" | "off";
export type ViewId = "iso" | "front" | "side" | "drive" | "top";

export const VIEWS: { id: ViewId; label: string }[] = [
  { id: "iso", label: "Iso" },
  { id: "front", label: "Front" },
  { id: "side", label: "Side" },
  { id: "drive", label: "Drive" },
  { id: "top", label: "Top" },
];

export const VIEW_CAM: Record<ViewId, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [2.55, 1.72, 2.45], target: [0, 0.9, 0] },
  front: { pos: [0.05, 1.12, 4.15], target: [0, 0.95, 0] },
  side: { pos: [4.3, 1.15, 0.35], target: [0, 0.95, 0] },
  drive: { pos: [-2.55, 1.25, 2.15], target: [-0.45, 0.72, 0] },
  top: { pos: [0.02, 5.1, 0.02], target: [0, 0.7, 0] },
};

export function estimates() {
  const innerR = M.drumR - M.shell;
  const geometric = Math.PI * innerR * innerR * M.drumL;
  const fill = 0.65;
  const working = geometric * fill;
  const density = 550;
  const mass = working * density;
  const days = 7;
  const perDay = mass / days;
  const motorRpm = 1450;
  const gear = 180;
  const chainRatio = 72 / 12;
  const drumRpm = motorRpm / gear / chainRatio;
  const skid = M.frameX1 - M.frameX0;
  const shimMm = Math.tan((2 * Math.PI) / 180) * skid * 1000;
  const envelope = {
    length: 2.3,
    width: 1.84,
    height: 1.64,
  };
  return {
    innerR,
    geometric,
    fill,
    working,
    density,
    mass,
    days,
    perDay,
    motorRpm,
    gear,
    chainRatio,
    drumRpm,
    shimMm,
    envelope,
  };
}

export const PARTS: {
  id: PartId;
  item: string;
  name: string;
  material: string;
  process: string;
  note: string;
}[] = [
  {
    id: "frame",
    item: "01",
    name: "Skid frame",
    material: "S235 RHS 60×60×3",
    process: "Saw, weld, powder coat RAL 7016",
    note: "Fork pockets and four leveling feet. 140 mm ground clearance before shims. The 2° process slope is shimmed at the feed end, not cut into the weldment.",
  },
  {
    id: "drum",
    item: "02",
    name: "Drum shell & end plates",
    material: "SS304, shell 5 mm",
    process: "Roll, longitudinal weld, flange rings, bolt-on ends",
    note: "Ø980 × 1500 mm outside. End plates unbolt so the flights can come out. Riding rings are shrunk or welded bands. No through-shaft.",
  },
  {
    id: "flights",
    item: "03",
    name: "Flight & lifters",
    material: "SS304 flat bar, 6 mm",
    process: "Press / roll to helix, stitch-weld to shell",
    note: "Single flight, about 3.2 turns, 120 mm radial width, 50 mm clearance to the shell. Six short lifters between turns. Inner edge clears the stationary sparge.",
  },
  {
    id: "support",
    item: "04",
    name: "Trunnion rollers",
    material: "Steel hubs, 90A polyurethane tires",
    process: "Turned shafts, pillow blocks",
    note: "Four rollers under two rings, 35° off vertical. One thrust roller against a ring face stops axial walk. Bearings stay outside the waste.",
  },
  {
    id: "drive",
    item: "05",
    name: "Motor, gearbox, chain",
    material: "Bought gearmotor, 16B chain",
    process: "Slotted base for tension, bolted guard",
    note: "1.5 kW, 180:1 worm box, 12-tooth pinion, 72-tooth drum sprocket. About 1.3 rpm at 50 Hz, 0.4–2 rpm on a VFD. Torque limiter between sprocket and end plate. Chain run is shorter than a 30-pitch rule of thumb.",
  },
  {
    id: "inlet",
    item: "06",
    name: "Load manway & sparge",
    material: "SS304 manway, SS pipe",
    process: "Folded neck, EPDM gasket, pipe with drilled holes",
    note: "Bulk waste goes through a 420×300 mm manway indexed to the top, not through the axle. The Ø60 mm sparge is stationary, enters at the feed end, and is bushed at the discharge end.",
  },
  {
    id: "discharge",
    item: "07",
    name: "Discharge port & chute",
    material: "SS304",
    process: "Welded chute, sliding cover on the drum",
    note: "Port indexed to the bottom over a stationary chute. Outlet is tote height, about 300 mm, not wheelie-bin height. A later auger can lift into a taller bin.",
  },
  {
    id: "vent",
    item: "08",
    name: "Air & biofilter",
    material: "Coated mild steel box, SS duct",
    process: "Folded duct, fan on isolators",
    note: "Small blower feeds the sparge. Exhaust fan holds the housing slightly negative and pushes odor through a biofilter box. Media is not selected yet.",
  },
  {
    id: "housing",
    item: "09",
    name: "Panels & hatch",
    material: "1.5 mm mild steel",
    process: "Laser, fold, powder coat RAL 9002",
    note: "Independently removable. Default view ghosts them so the drum stays readable. Green stripe is paint, not a lit feature.",
  },
  {
    id: "controls",
    item: "10",
    name: "Control & sensor provisions",
    material: "Sheet enclosure, conduit",
    process: "Punched gland plate, DIN rail later",
    note: "Empty enclosure, conduit, and three stationary glands only. No controller, HMI graphics, or sensors are designed in this pass.",
  },
];

export const NOTES: { title: string; body: string }[] = [
  {
    title: "What you are looking at",
    body: "A first mechanical concept for HELIX: a closed, horizontal-drum composter for kitchens and small waste rooms. Orbit it, ghost the panels, cut a section, and pull the assembly apart. This is not a SolidWorks pack, and it is not a drawing you can send to a shop. Every number is an assumption until someone runs the loads, the seals, and a wet test.",
  },
  {
    title: "Process path",
    body: "Index the drum so the manway is up, load, clamp, and tumble at under 2 rpm. The flight walks and drops the mass; the lifters stop it sledging along the shell. Air enters the stationary sparge and leaves through the headspace, the exhaust fan, and the biofilter. To unload, index the discharge port down, open the slide, and catch the compost in a tote.",
  },
  {
    title: "Why rollers, not a shaft",
    body: "A shaft through the drum would fight the sparge and the end access. The shell rides on four rollers. The drum is not welded on a slope: shim the feed-end feet so the discharge end sits lower. That keeps the frame square and the panels interchangeable.",
  },
  {
    title: "Drive, deliberately oversized",
    body: "Lifting a few hundred kilograms of waste once per revolution is not a 1.5 kW job. The motor is sized for a cold start and a jam — a spoon, a bone, a packed slug. The torque limiter should slip before the chain does. Confirm center distance and a 30-pitch chain rule before ordering the guard.",
  },
  {
    title: "Sensors stay off the spinning shell",
    body: "Temperature, humidity, and a gas port are glands on the stationary feed collar, probed along the sparge. No slip rings. A flag on the drum is only a bracket for a future index and lid-closed interlock. The enclosure has a blank window, a gland plate, and a conduit run. Do not treat the green lamp as a control system.",
  },
  {
    title: "Still open before metal",
    body: "Seal compound and life at the sparge collar. Manway gasket in real condensate. Biofilter media and fan static pressure. Whether 550 kg/m³ and a 7-day residence match the waste you actually get. Condensate traps. Noise. A stall test. Structural check of the ring welds and the roller brackets. Nothing here has a safety factor calculated.",
  },
];

export function mm(meters: number) {
  return Math.round(meters * 1000);
}

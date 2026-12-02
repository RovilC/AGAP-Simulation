// Exploded view, v6: the machine is split into three main groups. Clicking a group on the assembled
// machine explodes only that group (the other two are hidden). Inside a group, parts move into
// function clusters ("what they are for"); each cluster gets a heading callout and every part a name label.
//
// Cluster modes
//   grid  : parts are laid out in a neat grid (rows facing the camera) centred on `at`, small parts scaled
//           up to `maxScale` so they read at the same size as the reference image.
//   shift : the cluster moves by `off` (metres); `extra` adds per-part moves (regex → [x, y, z]);
//           `spread` pushes parts apart from the cluster centre on each axis.
// Matching is by the top-level object names in ProjectAGAP.glb.

export const MGROUPS = [
  { id: 'cp', name: 'Control Panel', icon: 'circuit-board', blurb: 'Electronics compartment on the left of the chamber, plus the solar panel unit',
    cam: [[-0.9, 2.6, 5.6], [-0.9, 0.85, -0.1]] },
  { id: 'ch', name: 'Drying Chamber', icon: 'layers', blurb: 'Chamber, trays, heaters, fans, sensors and the hot-air inlet pipe',
    cam: [[0.3, 3.0, 6.6], [0.25, 0.95, 0.0]] },
  { id: 'st', name: 'Biomass Stove', icon: 'flame', blurb: 'Firebrick stove, heat-exchanger tubes, hopper and chimney',
    cam: [[5.4, 3.0, 5.2], [1.95, 1.15, 0.0]] },
];

const CP_BOARDS = /^(Control_Backplate|AGAP_Mainboard|Raspberry_Pi|Pi_GPIO|MAX6675|HX711_LoadCell_Amp|DS3231|Exhaust_Temp_Control_Relay|Buck_12V|PROPOSED_(INA219|4ch|Blower|LoadCell_Junction|Alert_Buzzer|Servo_6V|External_Antenna))/;
const CP_AC = /^(AC_Power_Inlet|Main_Isolator_Body|AC_RCBO|AC_MCB|PROPOSED_AC_Mains|SSR_Heater|Terminal_Blocks|Power_DIN_Backplate|DIN_Rails)/;
const CP_DC = /^(Battery_12V|Battery_BMS|BMS_DIN|DC_Breaker|Automatic_Transfer|Blocking_Diode|DC_Fuse|AC_DC_Supply_Charger|Biomass_Link_Socket)/;
const CP_SOLAR = /^(Solar_Unit_Root|MPPT_Solar|Solar_Input_Socket)/;
const CP_PANEL = /^(Front_Panel|Button_|Emergency_Stop|Main_Isolator_Handle|Touchscreen_7in|Panel_Harness_Socket)/;
const CP_WIRES = /^(W_|Panel_Wire_|Panel_Harness_Plug)/;
const CP_BOX = /^(Compartment_|Divider_Insulation|Side_Panel|Chassis_Ground|Conduit_Gland)/;

const CH_ROOF = /^(Chamber_Glass_Roof|Chamber_Metal_Roof|Chamber_Fan|Cable_Roof_Fan)/;
const CH_DOORS = /^Door_Leaf/;
const CH_TRAYS = /^Mesh_Tray_/;
const CH_HEAT = /^(Finned_Tubular_Heater|Heater_Terminal_Box|Coil_Cover)/;
const CH_WEIGH = /^(Load_Cell|Cable_LoadCell)/;
const CH_SENS = /^(SHT31|Ktype|Cable_SHT31|Sensor_Power_Conduit|Riser_|Conduit_Junction)/;
const CH_EXH = /^(Exhaust_|Chamber_Heat_Shield|Chamber_Air_Inlet_Hole)/;
const CH_PIPE = /^(Stub_|Suction_Fan|Joint_Flange_Stub_Side|VBand)/;
const CH_BODY = /^(Chamber_|Drying_Rack_Frame|Leg_|Caster_)/;

const ST_BODY = /^(Heater_Floor_Slab|Heater_Brick_Masonry|Heater_Steel_Parts|Heater_Arched_Roof|Heater_Back_Panel|Heater_Angle_Iron_Frame|Front_Plaster|Front_Brick|Front_Angle|Front_Tube_Cleanout)/;
const ST_FIRE = /^(Heater_Inclined_Grate|Heater_Grate_Holes|Heater_Plastered_Baffle|Heater_Baffle_Rebar|Heater_Ash_Trap_Tray)/;
const ST_FUEL = /^(Hopper_|Heater_Primary_Air_Port|Front_Ash_Door)/;
const ST_HX = /^(HX_|Joint_Flange_Duct_Side|Duct_Collar)/;
const ST_SMOKE = /^Chimney/;

export const CLUSTERS = [
  // ---------- Control Panel ----------
  { g: 'cp', id: 'cp_box', name: 'Enclosure', icon: 'box', re: CP_BOX, mode: 'shift', off: [0, 0, 0],
    extra: [[/^(Compartment_Left_Side_Panel|Side_Panel)/, [-0.45, 0, 0]], [/^Compartment_Roof/, [0, 0.32, 0]]] },
  { g: 'cp', id: 'cp_panel', name: 'Operator panel', icon: 'monitor', re: CP_PANEL, mode: 'shift', off: [-0.7, 0.05, 1.0], spread: [1.8, 1.3, 1] },
  { g: 'cp', id: 'cp_boards', name: 'Controller & sensor boards', icon: 'cpu', re: CP_BOARDS, mode: 'grid', at: [0.55, 1.45, 0.45], cols: 5, gap: 0.05, maxScale: 2.8, minSize: 0.13 },
  { g: 'cp', id: 'cp_ac', name: 'AC power & heater switching', icon: 'zap', re: CP_AC, mode: 'grid', at: [0.55, 0.62, 0.45], cols: 5, gap: 0.05, maxScale: 2.4, minSize: 0.16 },
  { g: 'cp', id: 'cp_dc', name: 'Battery & DC power', icon: 'battery-charging', re: CP_DC, mode: 'grid', at: [-2.65, 0.72, 0.55], cols: 3, gap: 0.05, maxScale: 2.2, minSize: 0.14 },
  { g: 'cp', id: 'cp_solar', name: 'Solar power', icon: 'sun', re: CP_SOLAR, mode: 'grid', at: [-2.35, 0.62, -1.75], cols: 3, gap: 0.12, maxScale: 2.2, minSize: 0.16 },
  { g: 'cp', id: 'cp_wires', name: 'Wiring harness', icon: 'cable', re: CP_WIRES, mode: 'shift', off: [0, 0, 0.3], noPartLabels: true },
  // ---------- Drying Chamber ----------
  { g: 'ch', id: 'ch_roof', name: 'Glass roof & circulation fans', icon: 'fan', re: CH_ROOF, mode: 'shift', off: [0, 0.8, 0],
    extra: [[/^(Chamber_Glass_Roof|Chamber_Metal_Roof)/, [0, 0.38, 0]]] },
  { g: 'ch', id: 'ch_doors', name: 'Glass doors', icon: 'door-open', re: CH_DOORS, mode: 'shift', off: [0, 0, 0.62], spread: [1.35, 1, 1] },
  { g: 'ch', id: 'ch_trays', name: 'Mesh drying trays', icon: 'grid-3x3', re: CH_TRAYS, mode: 'shift', off: [2.65, 0.95, 0], spread: [1, 1.5, 1] },
  { g: 'ch', id: 'ch_heat', name: 'Electric heating', icon: 'heater', re: CH_HEAT, mode: 'shift', off: [-2.15, 0.02, 0],
    extra: [[/^Coil_Cover/, [0, 0.3, 0]], [/^Finned_Tubular_Heater_1/, [0, 0, 0.12]], [/^Finned_Tubular_Heater_3/, [0, 0, -0.12]]] },
  { g: 'ch', id: 'ch_weigh', name: 'Weighing (load cells)', icon: 'scale', re: CH_WEIGH, mode: 'shift', off: [-2.15, 0.72, 0] },
  { g: 'ch', id: 'ch_sens', name: 'Sensors & conduit', icon: 'thermometer', re: CH_SENS, mode: 'shift', off: [0, 0, -1.05] },
  { g: 'ch', id: 'ch_exh', name: 'Exhaust & heat shield', icon: 'wind', re: CH_EXH, mode: 'shift', off: [0.5, 0.0, 0],
    extra: [[/^Exhaust_/, [0.12, 0.42, 0]]] },
  { g: 'ch', id: 'ch_pipe', name: 'Hot-air inlet pipe', icon: 'arrow-left-right', re: CH_PIPE, mode: 'shift', off: [1.05, -0.05, 0], spread: [2.4, 1, 1],
    extra: [[/^VBand/, [0, 0, 0.12]]] },
  { g: 'ch', id: 'ch_body', name: 'Chamber body & frame', icon: 'box', re: CH_BODY, mode: 'shift', off: [0, 0, 0],
    extra: [[/^Chamber_Back_Wall/, [0, 0, -0.55]], [/^Chamber_Left_Divider_Wall/, [-0.45, 0, 0]], [/^Chamber_Right_Wall/, [0.42, 0, 0]], [/^Chamber_Roof_Frame/, [0, 0.55, 0]], [/^Chamber_Door_Jamb/, [0, 0, 0.18]]] },
  // ---------- Biomass Stove ----------
  { g: 'st', id: 'st_body', name: 'Stove body (firebrick)', icon: 'brick-wall', re: ST_BODY, mode: 'shift', off: [0, 0, 0],
    extra: [[/^Heater_Brick_Masonry/, [0, 1.15, 0]], [/^Heater_Arched_Roof/, [0, 1.75, 0]], [/^Heater_Steel_Parts/, [0.6, 0, 0]],
      [/^(Heater_Back_Panel|Heater_Angle_Iron_Frame)/, [0, 0, -0.85]], [/^(Front_Plaster|Front_Brick|Front_Angle)/, [0, 0, 0.8]], [/^Front_Tube_Cleanout/, [0, 0, 1.15]]] },
  { g: 'st', id: 'st_fire', name: 'Firebox interior', icon: 'flame', re: ST_FIRE, mode: 'shift', off: [0, 0, 0],
    extra: [[/^Heater_Ash_Trap_Tray/, [-0.25, 0, 0]]] },
  { g: 'st', id: 'st_fuel', name: 'Fuel, air & ash', icon: 'package', re: ST_FUEL, mode: 'shift', off: [0, 0, 0],
    extra: [[/^Hopper_Wedge/, [0, 0, -1.3]], [/^Hopper_Lid/, [0, 0.25, -1.3]], [/^Heater_Primary_Air_Port/, [0, 0, -1.05]], [/^Front_Ash_Door/, [0, 0, 1.15]]] },
  { g: 'st', id: 'st_hx', name: 'Heat exchanger', icon: 'arrow-left-right', re: ST_HX, mode: 'shift', off: [0, 0.45, 0],
    extra: [[/^HX_Outlet/, [-0.3, 0, 0]], [/^HX_Intake/, [0.32, 0, 0]], [/^(Duct_Collar|Joint_Flange_Duct_Side)/, [-0.55, 0, 0]]] },
  { g: 'st', id: 'st_smoke', name: 'Chimney', icon: 'wind', re: ST_SMOKE, mode: 'shift', off: [0, 1.05, 0] },
];

export const clusterOf = (name) => CLUSTERS.find((c) => c.re.test(name)) || null;
export const groupOf = (name) => { const c = clusterOf(name); return c ? c.g : null; };

// Friendly part name from the object name: "AC_RCBO_2P_32A_30mA" → "AC RCBO 2P 32A 30mA"
const NICE = { DevKit: 'DevKit', LoadCell: 'load cell', DeepCycle: 'deep-cycle', '13V8': '13.8 V', '12V': '12 V', '5V': '5 V', '6V': '6 V', I2C: 'I²C', '20x4': '20×4', '4ch': '4-ch', Amp: 'amp' };
const RENAME = {
  Battery_12V_DeepCycle: 'LiFePO4 battery bank (2 × 12.8 V 100 Ah)', AC_DC_Supply_Charger_13V8_20A: 'LiFePO4 charger 14.6 V 20 A',
  PROPOSED_INA219_Battery_Monitor: 'INA226 battery monitor (add-on)', MAX6675_Thermocouple_Amp: 'MAX31855 thermocouple interface',
  AC_RCBO_2P_32A_30mA: 'RCBO 30 A / 30 mA', AC_Power_Inlet_IP44_32A: 'Power inlet (NEMA L6-30, 30 A)', PROPOSED_AC_Mains_Detector: 'Grid-presence detector (add-on)',
  PROPOSED_External_Antenna: '4G/SMS antenna, SIM7600G-H (add-on)', PROPOSED_Blower_PWM_Driver: 'PCA9685 PWM / blower driver (add-on)',
  Automatic_Transfer_Switch: 'Automatic transfer switch (not used in revised design)', Blocking_Diode_Module: 'Blocking-diode module (not used in revised design)',
  Exhaust_Temp_Control_Relay: 'Temperature-control relay (not used in revised design)', Battery_BMS_Charge_Controller: 'BMS (built into the LiFePO4 batteries)',
};
export function partName(n) {
  if (RENAME[n]) return RENAME[n];
  let s = n.replace(/^PROPOSED_/, '').replace(/_\d+$/, (m) => ' ' + m.slice(1)).split('_').map((w) => NICE[w] || w).join(' ');
  s = s.replace(/\bto\b/gi, '→').replace(/\s+/g, ' ').trim();
  return /^PROPOSED_/.test(n) ? s + ' (add-on)' : s;
}

// Compute every part's exploded transform once (needs the parts' base bounding boxes).
// parts: [{ o, base: {p, r, s}, c0: Vector3 (bbox centre), size: Vector3 }]
export function layoutClusters(THREE, parts) {
  const out = new Map();
  for (const C of CLUSTERS) {
    const mem = parts.filter((q) => C.re.test(q.o.name) && clusterOf(q.o.name) === C);
    if (!mem.length) continue;
    const cen = new THREE.Vector3(); mem.forEach((q) => cen.add(q.c0)); cen.divideScalar(mem.length);
    C.center0 = cen.clone();
    if (C.mode === 'grid') {
      // biggest first, laid out in rows facing +z
      const items = mem.map((q) => {
        const md = Math.max(q.size.x, q.size.y, q.size.z, 1e-3);
        const k = Math.min(C.maxScale || 1, Math.max(1, (C.minSize || 0) / md));
        return { q, k, w: q.size.x * k, h: q.size.y * k };
      }).sort((a, b) => b.w * b.h - a.w * a.h);
      const rows = []; for (let i = 0; i < items.length; i += C.cols) rows.push(items.slice(i, i + C.cols));
      const rowH = rows.map((r) => Math.max(...r.map((it) => it.h)));
      const totH = rowH.reduce((a, b) => a + b, 0) + C.gap * (rows.length - 1);
      let y = C.at[1] + totH / 2;
      rows.forEach((r, ri) => {
        const totW = r.reduce((a, it) => a + it.w, 0) + C.gap * (r.length - 1);
        let x = C.at[0] - totW / 2; const yc = y - rowH[ri] / 2;
        for (const it of r) {
          const slot = new THREE.Vector3(x + it.w / 2, yc, C.at[2]);
          const rel = it.q.c0.clone().sub(it.q.base.p).multiplyScalar(it.k); // bbox centre offset after scaling about the origin
          out.set(it.q.o, { p: slot.sub(rel), k: it.k, C });
          x += it.w + C.gap;
        }
        y -= rowH[ri] + C.gap;
      });
      C.center1 = new THREE.Vector3(...C.at);
    } else {
      const sp = C.spread || [1, 1, 1];
      const c1 = cen.clone().add(new THREE.Vector3(...C.off));
      for (const q of mem) {
        const d = q.c0.clone().sub(cen);
        const ex = (C.extra || []).find(([re]) => re.test(q.o.name));
        const mv = new THREE.Vector3(C.off[0] + d.x * (sp[0] - 1), C.off[1] + d.y * (sp[1] - 1), C.off[2] + d.z * (sp[2] - 1));
        if (ex) mv.add(new THREE.Vector3(...ex[1]));
        out.set(q.o, { p: q.base.p.clone().add(mv), k: 1, C });
      }
      C.center1 = c1;
    }
  }
  return out;
}

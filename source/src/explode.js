// Exploded-view groups (how parts move apart) and component info (what you see when you click a part).
// Matching is by the object names in ProjectAGAP.glb.

export const GROUPS = [
  { id: 'heaters', label: 'Finned tubular heaters ×3', re: /^(Finned_Tubular_Heater|Heater_Terminal_Box)/, off: [0, 0, 1.05] },
  { id: 'coilcover', label: 'Coil cover plate', re: /^Coil_Cover/, off: [0, 0, 0.62] },
  { id: 'trays', label: 'Mesh trays ×6', re: /^Mesh_Tray_/, off: [0, 0.9, 0], tray: true },
  { id: 'loadcell', label: 'Load cell', re: /^(Load_Cell|Cable_LoadCell)/, off: [0, 0, 1.55] },
  { id: 'roof', label: 'Roof: glass + fans + exhaust', re: /^(Chamber_Glass_Roof|Chamber_Metal_Roof|Chamber_Roof_Frame|Chamber_Fan|Exhaust_|Cable_Roof_Fan|Riser_Fan)/, off: [0, 1.95, 0] },
  { id: 'doors', label: 'Glass doors', re: /^Door_Leaf/, off: [0, 0, 0.5] },
  { id: 'rack', label: 'Drying rack frame', re: /^Drying_Rack_Frame/, off: [0, 0.45, 0] },
  { id: 'control', label: 'Control compartment', re: /^(Compartment_|Front_Panel|Button_|Emergency|Main_Isolator|Panel_|Side_Panel|AC_|Control_|AGAP_Main|Raspberry_Pi|Pi_GPIO|Touchscreen_|MAX6675|HX711|DS3231|Exhaust_Temp|Buck_|Power_DIN|DIN_|DC_|Automatic_|SSR_|Blocking|Terminal_|Battery|BMS|MPPT|Solar_Input|Biomass_Link|Conduit_Gland|Chassis|W_|PROPOSED_|Divider_Insulation)/, off: [-0.9, 0, 0.1] },
  { id: 'sensors', label: 'Sensors: SHT31 + K-type', re: /^(SHT31|Ktype|Sensor_Power|Riser_Sensors|Cable_SHT31|Conduit_Junction)/, off: [0, 0, -0.35] },
  { id: 'duct', label: 'Suction fan + quick-release duct', re: /^(Stub_|Suction_Fan|Joint_Flange|VBand|Duct_Collar)/, off: [0.6, 0, 0.4] },
  { id: 'furnace', label: 'Biomass furnace + HX tubes', re: /^(Heater_|Front_Plaster|Front_Brick|Front_Angle|Front_Ash|Front_Tube|Hopper_|HX_|Chimney)/, off: [1.25, 0, 0] },
  { id: 'solar', label: 'Solar panel unit', re: /^Solar_Unit_Root/, off: [0, 0, -0.8] },
  { id: 'walls', label: 'Chamber walls', re: /^Chamber_Back_Wall/, off: [0, 0, -0.5] },
];
// extra per-object moves on top of the group offset
export function extraOffset(name) {
  if (/^Mesh_Tray_(\d)/.test(name)) return [0, (+name.split('_').pop() - 1) * 0.13, 0];
  // biomass stove comes apart in layers so the inside (grate, baffle, ash trap, tubes) can be seen
  if (/^(HX_Tube_Bank|HX_Outlet|HX_Intake)/.test(name)) return [0, 0.45, 0];
  if (/^Heater_Brick_Masonry/.test(name)) return [0, 1.15, 0];
  if (/^Heater_Arched_Roof/.test(name)) return [0, 1.75, 0];
  if (/^Chimney/.test(name)) return [0, 1.9, 0];
  if (/^(Front_Plaster|Front_Brick|Front_Angle|Front_Ash|Front_Tube)/.test(name)) return [0, 0, 0.8];
  if (/^(Heater_Back_Panel|Heater_Angle_Iron_Frame|Heater_Primary_Air_Port|Hopper_)/.test(name)) return [0, 0, -0.85];
  if (/^Heater_Steel_Parts/.test(name)) return [0.6, 0, 0];
  if (/^Chamber_Fan/.test(name)) return [0, 0.22, 0];
  if (/^Exhaust_/.test(name)) return [0.3, 0, 0];
  if (/^(Front_Panel|Button_|Emergency|Main_Isolator_Handle|Touchscreen_)/.test(name)) return [0, 0, 0.5];
  if (/^(Compartment_Left_Side_Panel|Side_Panel)/.test(name)) return [-0.45, 0, 0];
  return [0, 0, 0];
}

// Component info shown in the app-style card. First regex that matches the clicked object's top-level name wins.
// Specs and costs: Fabrication Dimensions & Component Updates (Nov 11, 2026) and Components.docx.
const M3 = ['Electric', 'Biomass', 'Solar'];
export const INFO = [
  { re: /^Finned_Tubular_Heater|^Heater_Terminal_Box/, icon: 'heater', cat: 'Heating · Electric', name: 'Finned tubular heaters',
    chips: [['Rating', '1.5 kW / 230 V'], ['Qty', '3'], ['Finned length', '≈ 161 cm']],
    fn: 'Main heat source when grid power is available. They run along the chamber floor under the coil cover and heat the air below the trays; the fans spread it. Each heater has its own SSR, switched by the Raspberry Pi to hold the set temperature (≈ 70 °C, 80 °C maximum). KSD301 80 °C auto-reset cutoffs on the heater contactor cut them independently of the controller.',
    modes: ['Electric'], links: ['SSR ×3 (with heatsinks) ← Raspberry Pi', 'Heater contactor + KSD301 80 °C cutoffs', 'Dedicated 30 A circuit, RCBO 30 A / 30 mA', 'Terminals in a 64 × 7.5 cm box on the compartment side', 'App: Init (°C), "Umiinit" status'] },
  { re: /^Coil_Cover/, icon: 'grid-3x3', cat: 'Construction', name: 'Coil cover (removable false floor)',
    chips: [['Size', '169.4 × 94.7 cm'], ['Height', '8.5 cm above floor'], ['Material', 'Perforated SS304 1.5 mm']],
    fn: 'Guards the heaters and spreads their heat evenly under tray 1. Has cut-outs at the four rack corners for the load cells and lifts out on six handles for cleaning.', modes: M3, links: ['Load-cell cut-outs 5.6 × 5.6 cm'] },
  { re: /^Mesh_Tray_/, icon: 'layers', cat: 'Mechanical', name: 'Fine-mesh drying trays',
    chips: [['Qty', '6'], ['Size', '162.1 × 75.5 cm'], ['Spacing', '10 cm'], ['Mesh', '5 mm SS304']],
    fn: 'Woven SS304 mesh trays that hold the fish; about 70 % open so hot air passes above and below every fish, and small fish such as dilis cannot fall through.', modes: M3, links: ['Rack (sits on 4 load cells)', 'Tray 1 at 52 cm, tray 6 at 102 cm from ground'] },
  { re: /^Load_Cell|^Cable_LoadCell/, icon: 'scale', cat: 'Sensors & monitoring', name: 'Load cells + HX711',
    chips: [['Qty', '4 × 50 kg'], ['Size', '3.5 × 3.5 × 4 cm']],
    fn: 'The whole rack rests on four load cells, one under each corner. A junction board combines them into one HX711 input so the Raspberry Pi reads the batch weight. Weight loss is the drying progress, and the endpoint is: at or below target and stable for 30 minutes.', modes: M3, links: ['Load-cell junction board → HX711 → Raspberry Pi', 'App: Timbang, % nabawas, graph'] },
  { re: /^Chamber_Glass_Roof/, icon: 'sun', cat: 'Mechanical', name: 'Tempered glass roof (front half)',
    chips: [['Size', '166 × 44.6 cm'], ['Glass', '8 mm tempered'], ['Slope', '8.5°']],
    fn: 'Lets sunlight into the chamber for solar-assisted drying while keeping rain, dust and insects off the fish.', modes: ['Solar'], links: ['Back half: SS304 sheet with the roof fans'] },
  { re: /^Chamber_Fan/, icon: 'fan', cat: 'Airflow', name: 'Roof circulation fans',
    chips: [['Qty', '2 (+ suction fan = 3 fans)'], ['Size', 'Ø20 × 4 cm'], ['Supply', '12 V DC, battery bus']],
    fn: 'Hang under the metal half of the roof, 130 cm apart, and keep air moving across all six trays so the heat is even and moist air does not stagnate. Powered straight from the battery bus, so they keep running during outages.', modes: M3, links: ['MOSFET fan driver + PCA9685 ← Raspberry Pi', 'LiFePO4 battery bus 12 V'] },
  { re: /^Exhaust_Hood|^Exhaust_Damper|^Exhaust_Servo/, icon: 'wind', cat: 'Airflow', name: 'Exhaust hood + servo damper',
    chips: [['Hood', '28 × 16 × 9 cm'], ['Fan', 'Ø11 cm'], ['Servo', 'MG996R']],
    fn: 'On the right wall, centred 98 cm high. Five pivoting blades open wider as humidity rises so moist air leaves the chamber.', modes: M3, links: ['Servo ← 6 V buck ← Raspberry Pi', 'SHT31 humidity reading'] },
  { re: /^Door_Leaf|^Chamber_Door_Jamb/, icon: 'door-open', cat: 'Construction', name: 'Double glass doors',
    chips: [['Opening', '170 × 83 cm'], ['Leaf', '84.7 × 83 cm'], ['Window', '6 mm glass'], ['Hinges', '6']],
    fn: 'Two side-hinged leaves with tempered-glass windows so the fish can be checked without opening. High-temperature silicone gasket seals in the heat.', modes: M3, links: ['Astragal + latch on the right leaf'] },
  { re: /^Drying_Rack_Frame/, icon: 'boxes', cat: 'Mechanical', name: 'Drying rack',
    chips: [['Size', '166 × 80 × 66 cm'], ['Tube', '2.5 × 2.5 cm SS304'], ['Base', '42 cm from ground']],
    fn: 'Holds the six trays 10 cm apart and stands on the four load cells.', modes: M3, links: [] },
  { re: /^Raspberry_Pi|^Pi_GPIO/, icon: 'cpu', cat: 'Control', name: 'Raspberry Pi 4B main controller', chips: [['Board', 'Pi 4 Model B · 4 GB'], ['Link', 'Wi-Fi + 4G/SMS']],
    fn: 'Reads every sensor, switches the heaters, fans and damper, runs the touchscreen and talks to the AGAP app. Mounted behind the touchscreen on the cool side of the compartment, away from the chamber and firebox.', modes: M3, links: ['Touch Display 2 (DSI ribbon, 5 V from GPIO)', 'Sensors via GPIO breakout header', 'SSR ×3, fan driver, servo', 'SIM7600G-H 4G/SMS HAT (push alerts, SMS fallback)'] },
  { re: /^AGAP_Mainboard/, icon: 'circuit-board', cat: 'Control', name: 'AGAP mainboard', chips: [['Size', '18 × 20 cm'], ['Centre', '79.5 cm high']],
    fn: 'Custom carrier PCB that all control modules plug into, for tidy and serviceable wiring.', modes: M3, links: ['Control backplate (galvanised)'] },
  { re: /^MAX6675|^Ktype/, icon: 'thermometer', cat: 'Sensors & monitoring', name: 'K-type thermocouples + MAX31855', chips: [['Probes', '2 (tray level + heater plenum)'], ['Height', '85 cm']],
    fn: 'Measure the chamber air at tray level and the heater-plenum air (two MAX31855 interfaces on SPI). They hold the set temperature, trigger the "temperature dropping" refuel alert in biomass mode, and at 80 °C open the exhaust vent fully.', modes: M3, links: ['MAX31855 ×2 → Raspberry Pi (SPI)', 'App: Init (°C)'] },
  { re: /^SHT31|^Cable_SHT31/, icon: 'droplets', cat: 'Sensors & monitoring', name: 'SHT31 humidity sensor', chips: [['Guard', '8 × 4 × 6 cm'], ['Height', '85 cm']],
    fn: 'Monitors chamber humidity inside a perforated stainless guard, so moist air can be vented through the exhaust.', modes: M3, links: ['App: Halumigmig', 'Exhaust damper'] },
  { re: /^HX711/, icon: 'scale', cat: 'Sensors & monitoring', name: 'HX711 load-cell amplifier', chips: [['Input', '4 cells via junction board']], fn: 'Amplifies the load-cell signal so the Raspberry Pi can read the weight.', modes: M3, links: ['Load cells → Raspberry Pi'] },
  { re: /^DS3231/, icon: 'clock', cat: 'Control', name: 'DS3231 real-time clock', chips: [], fn: 'Keeps accurate drying time even offline, for batch logs.', modes: M3, links: ['App: elapsed time, Rekord'] },
  { re: /^Touchscreen_/, icon: 'monitor', cat: 'Monitoring', name: 'Raspberry Pi Touch Display 2 (7″)', chips: [['Screen', '7 in, 720 × 1280'], ['Height', '103 cm']],
    fn: 'On-machine touchscreen that replaces the LCD and its navigation buttons: temperature, humidity, weight, time left, mode and power source, with full-screen alerts. It works without the internet, so a whole batch can be run from it.', modes: M3, links: ['Raspberry Pi DSI ribbon', '5 V from the GPIO header'] },
  { re: /^SSR_Heater/, icon: 'toggle-right', cat: 'Control', name: 'Solid-state relays', chips: [['Qty', '3'], ['Type', 'SSR-40DA + heatsink']], fn: 'Switch each heater on and off under Raspberry Pi control; about 6.5 A each, so each has a DIN heatsink.', modes: ['Electric'], links: ['Heaters ×3'] },
  { re: /^Battery_12V/, icon: 'battery-charging', cat: 'Power', name: 'LiFePO4 battery bank', chips: [['Bank', '2 × 12.8 V 100 Ah'], ['Energy', '200 Ah · 2,560 Wh'], ['Runtime', '≈ 10 h at 123 W']],
    fn: 'Two LiFePO4 batteries with built-in BMS, in parallel, permanently connected to the low-voltage bus. They power the Raspberry Pi, touchscreen, sensors, 4G module and fans through brownouts and in biomass/solar mode: 8 h of biomass drying plus a 2 h margin. They never power the heaters.', modes: M3, links: ['LiFePO4 charger 14.6 V 20 A', 'MPPT solar controller', 'INA226 battery monitor'] },
  { re: /^Automatic_Transfer_Switch/, icon: 'arrow-left-right', cat: 'Power', name: 'Automatic transfer switch (not used)', chips: [['Status', 'Removed in revised design']], fn: 'Shown in the 3D model from the earlier design; the revised proposal removes it. The battery now stays on the low-voltage bus while the charger keeps it full, so no switching is needed when the grid fails.', modes: [], links: ['Grid-presence detector → Raspberry Pi (replaces it)'] },
  { re: /^MPPT|^Solar_Input/, icon: 'sun-medium', cat: 'Power', name: '12 V MPPT solar charge controller', chips: [['Rating', '≈ 15 A']], fn: 'Charges the battery from the 150 W panel.', modes: ['Solar', 'Biomass'], links: ['Solar input socket (back, 40 cm high)'] },
  { re: /^Solar_Unit_Root|^Solar_/, icon: 'sun', cat: 'Power', name: '150 W solar panel + stand', chips: [['Panel', '148 × 67 cm'], ['Tilt', '35°']], fn: 'Generates electricity for the battery (not heat). Detachable stand behind the dryer.', modes: ['Solar', 'Biomass'], links: ['MPPT controller'] },
  { re: /^AC_RCBO|^AC_MCB/, icon: 'shield-alert', cat: 'Power', name: 'RCBO + heater MCB', chips: [['RCBO', '30 A / 30 mA'], ['MCB', '25 A 2P']], fn: 'Protect people and wiring on the AC side when the 4.5 kW of heaters (≈ 19.6 A) are running, on a dedicated 30 A two-pole circuit with 5.5 mm² wire.', modes: ['Electric'], links: ['NEMA L6-30 power inlet'] },
  { re: /^AC_Power_Inlet/, icon: 'plug', cat: 'Power', name: 'AC power inlet', chips: [['Plug', 'NEMA L6-30 locking, 30 A'], ['Position', 'left side, 42 cm']], fn: 'Grid connection on a dedicated 30 A circuit; the three heaters draw about 19.6 A.', modes: ['Electric'], links: ['Isolator → RCBO'] },
  { re: /^AC_DC_Supply/, icon: 'plug-zap', cat: 'Power', name: 'LiFePO4 charger', chips: [['Output', '14.6 V · 20 A']], fn: 'Converts 230 V AC to DC: runs the low-voltage loads and keeps the battery bank charged while grid power is available. Replaces the earlier 13.8 V supply and separate AC-DC adapter.', modes: ['Electric'], links: ['LiFePO4 battery bank'] },
  { re: /^Emergency_Stop|^Main_Isolator/, icon: 'shield-alert', cat: 'Safety', name: 'Emergency stop + main isolator', chips: [['E-stop', 'Ø22 mm'], ['Isolator', '32 A rotary']], fn: 'Quick shutdown of the heaters and biomass blower; the isolator cuts all power.', modes: M3, links: [] },
  { re: /^Front_Panel|^Button_/, icon: 'layout-panel-left', cat: 'Control', name: 'Removable front control panel', chips: [['Size', '26 × 85 × 1.2 cm'], ['Screen', '7″ touch, 103 cm high'], ['Physical', 'ON/OFF + E-stop']],
    fn: 'Front of the power/control compartment: 7″ touchscreen, emergency stop, main ON/OFF isolator handle and intake louvres. Only ON/OFF and the E-stop remain physical controls. Lifts off on thumb screws.', modes: M3, links: ['Touchscreen ← Raspberry Pi'] },
  { re: /^Buck_/, icon: 'zap', cat: 'Power', name: '12 V → 5 V 5 A buck converter', chips: [],
    fn: 'Steps the battery voltage down to the 5 V the Raspberry Pi and touchscreen need.', modes: M3, links: [] },
  { re: /^Suction_Fan|^Stub_|^Joint_Flange|^VBand|^Duct_Collar/, icon: 'fan', cat: 'Airflow · Biomass', name: 'Suction fan + quick-release joint', chips: [['Pipe', 'Ø12 cm at 62 cm'], ['Fan', 'Ø19 × 16 cm']],
    fn: 'Pulls clean hot air from the heat exchanger into the chamber through one straight pipe. The V-band clamp 30 cm out lets the stove be detached in seconds.', modes: ['Biomass'], links: ['Heat-exchanger tubes'] },
  { re: /^HX_/, icon: 'flame', cat: 'Heating · Biomass', name: 'Heat-exchanger tubes', chips: [['Tubes', '7 × Ø4.8 cm'], ['Surface', '≈ 1 m²']],
    fn: 'Tubes run straight through the stove. Air passing inside them gets hot without touching smoke, so the fish stay clean.', modes: ['Biomass'], links: ['Screened intake plenum (right)', 'Outlet taper → suction fan'] },
  { re: /^Hopper_/, icon: 'package', cat: 'Heating · Biomass', name: 'Fuel hopper', chips: [['Opening', '41.2 cm wide'], ['Depth', '37.4 cm'], ['Rim', '82 cm high']],
    fn: 'Where the operator loads wood, at the back of the stove; it feeds the inclined grate. Refuelling is manual; the app reminds the operator when the temperature drops.', modes: ['Biomass'], links: [] },
  { re: /^Chimney/, icon: 'wind', cat: 'Heating · Biomass', name: 'Chimney', chips: [['Pipe', 'Ø11 × 138 cm'], ['Top', '220 cm']], fn: 'Sends smoke up and away from the dryer, with a spark arrester and rain cap.', modes: ['Biomass'], links: [] },
  { re: /^Heater_Primary_Air_Port/, icon: 'wind', cat: 'Heating · Biomass', name: 'Primary air port', chips: [['Opening', 'Ø6.8 cm'], ['Height', '17 cm']], fn: 'Opening or closing it controls how much air feeds the fire, and so how hot it burns.', modes: ['Biomass'], links: [] },
  { re: /^Front_Ash_Door/, icon: 'box', cat: 'Heating · Biomass', name: 'Ash door', chips: [['Door', '25.6 × 24 cm'], ['Height', '4.5 – 28.5 cm']], fn: 'Opens the bottom of the firebox. The ash pan is pulled out through here after the batch, once the stove is cool.', modes: ['Biomass'], links: [] },
  // inside the stove (visible when the stove is exploded)
  { re: /^Heater_Inclined_Grate_Plate|^Heater_Grate_Holes/, icon: 'grid-3x3', cat: 'Stove interior', name: 'Inclined grate', chips: [['Size', '45.6 × 39.3 cm'], ['Slope', '43°'], ['Holes', 'Ø1.5 cm, 8 × 12'], ['Plate', '6 mm steel']],
    fn: 'Wood dropped through the hopper slides down this sloped, drilled plate. Air from the primary air port rises through the holes, so the fuel burns from below.', modes: ['Biomass'], links: ['Fuel hopper', 'Primary air port'] },
  { re: /^Heater_Plastered_Baffle|^Heater_Baffle_Rebar/, icon: 'brick-wall', cat: 'Stove interior', name: 'Standing baffle', chips: [['Thick', '5.6 cm'], ['Height', '3.5 – 55 cm'], ['Build', 'Brick + cement plaster, rebar on top']],
    fn: 'Separates the firebox from the left gas passage. Flames and hot gas must rise over it, past the heat-exchanger tubes, before they reach the chimney.', modes: ['Biomass'], links: ['Heat-exchanger tubes', 'Chimney'] },
  { re: /^Heater_Ash_Trap_Tray/, icon: 'box', cat: 'Stove interior', name: 'Ash-trap tray', chips: [['Size', '6.4 × 30 × 10 cm'], ['Material', '3 mm steel']],
    fn: 'Sits on the floor of the left gas passage and catches fine ash carried over the baffle, so it does not build up under the chimney.', modes: ['Biomass'], links: ['Standing baffle'] },
  { re: /^Heater_Floor_Slab/, icon: 'layers', cat: 'Stove interior', name: 'Floor slab', chips: [['Size', '96.4 × 100 × 3.5 cm'], ['Material', 'Firebrick']], fn: 'Firebrick base of the whole stove; the grate, step wall and baffle stand on it.', modes: ['Biomass'], links: [] },
  { re: /^Heater_Brick_Masonry/, icon: 'brick-wall', cat: 'Stove body', name: 'Firebrick walls + roof slabs', chips: [['Left wall', '6.2 cm'], ['Main roof', '5.2 cm'], ['Firebox', '45.8 × 100 cm']],
    fn: 'Firebrick shell that holds the heat in: the left wall, the low roof over the gas passage and the main roof slab over the firebox.', modes: ['Biomass'], links: [] },
  { re: /^Heater_Steel_Parts/, icon: 'layers', cat: 'Stove body', name: 'Right steel wall + step wall', chips: [['Right wall', '5 mm plate'], ['Step wall', '45.6 × 25.5 cm']], fn: 'Steel plate closing the right side of the firebox, plus the short step wall that holds the low end of the grate.', modes: ['Biomass'], links: ['Inclined grate'] },
  { re: /^Heater_Arched_Roof/, icon: 'brick-wall', cat: 'Stove body', name: 'Arched crown', chips: [['Height', '82 – 91 cm'], ['Depth', '104 cm'], ['Material', 'Solid cement']], fn: 'Cement arch over the roof slabs. It adds mass, so the stove keeps an even heat between refuels.', modes: ['Biomass'], links: [] },
  { re: /^Heater_Back_Panel/, icon: 'layers', cat: 'Stove body', name: 'Back panel + feed slot', chips: [['Plaster', '0.6 cm'], ['Feed slot', '39.6 × 12 cm'], ['Slot height', '55.8 – 67.8 cm']], fn: 'Back face of the stove. Wood from the hopper enters the firebox through the feed slot.', modes: ['Biomass'], links: ['Fuel hopper'] },
  { re: /^Front_Tube_Cleanout/, icon: 'door-open', cat: 'Stove body', name: 'Tube cleanout door', chips: [['Size', '36.8 × 15.8 cm'], ['Height', '54.1 – 69.9 cm']], fn: 'Opens in front of the heat-exchanger tubes so soot can be brushed off them.', modes: ['Biomass'], links: ['Heat-exchanger tubes'] },
  { re: /^(Heater_|Front_Plaster|Front_Brick|Front_Angle|Front_Tube)/, icon: 'brick-wall', cat: 'Heating · Biomass', name: 'Biomass stove (firebrick)', chips: [['Size', '96.4 × 100 × 82 cm'], ['Arch', '91 cm']],
    fn: 'Detachable firebrick stove that burns local wood or biomass. It heats the exchanger tubes, not the fish directly.', modes: ['Biomass'], links: [] },
  { re: /^PROPOSED_/, icon: 'circuit-board', cat: 'Electronics add-on', name: 'Electronics add-on', chips: [], fn: 'Added module: grid-presence (AC-mains) detector, INA226 battery monitor, MOSFET fan driver, PCA9685 PWM/blower driver, load-cell junction board, buzzer, servo buck, or the SIM7600G-H 4G/SMS antenna.', modes: M3, links: ['Raspberry Pi (I²C / GPIO)'] },
  { re: /^Control_Backplate/, icon: 'layers', cat: 'Control', name: 'Control backplate', chips: [], fn: 'Galvanised plate in the upper compartment that the mainboard, Raspberry Pi and modules are screwed to.', modes: M3, links: ['AGAP mainboard'] },
  { re: /^Power_DIN_Backplate|^DIN_Rails|^Terminal_Blocks/, icon: 'layers', cat: 'Power', name: 'DIN rails + terminal blocks', chips: [], fn: 'Lower-compartment rails that hold the breakers, relays and terminal blocks, so every circuit is labelled and easy to service.', modes: M3, links: [] },
  { re: /^DC_Breaker|^DC_Fuse_Distribution/, icon: 'shield-alert', cat: 'Power', name: 'DC fuse / breaker distribution', chips: [], fn: 'Protects the battery, controller and fan circuits on the 12 V side.', modes: M3, links: ['LiFePO4 battery bank'] },
  { re: /^Blocking_Diode/, icon: 'zap', cat: 'Power', name: 'Blocking-diode module (not used)', chips: [['Status', 'Removed in revised design']], fn: 'Shown in the 3D model from the earlier design; the revised proposal removes it. The battery is permanently on the low-voltage bus, so no power-OR diodes are needed.', modes: [], links: [] },
  { re: /^Exhaust_Temp_Control_Relay/, icon: 'toggle-right', cat: 'Control', name: 'Temperature-control relay (not used)', chips: [['Status', 'Removed in revised design']], fn: 'Shown in the 3D model from the earlier design; the revised proposal removes it. Over-temperature is now handled by the Raspberry Pi (vent fully open at 80 °C) and by KSD301 cutoffs on the heater contactor.', modes: [], links: [] },
  { re: /^Battery_BMS|^BMS_/, icon: 'battery-charging', cat: 'Power', name: 'BMS (built into the batteries)', chips: [], fn: 'Each LiFePO4 battery has its own built-in BMS, so the separate BMS shown in the model is no longer needed in the revised design.', modes: M3, links: ['LiFePO4 battery bank'] },
  { re: /^Biomass_Link_Socket/, icon: 'plug', cat: 'Power', name: 'Biomass link socket', chips: [['Position', 'back of the compartment']], fn: 'Connector for the biomass stove\'s combustion-air blower, so the stove can be unplugged when it is detached.', modes: ['Biomass'], links: ['PCA9685 / blower driver'] },
  { re: /^Panel_Harness|^Panel_Wire/, icon: 'cable', cat: 'Wiring', name: 'Front-panel harness', chips: [], fn: 'Plug-in harness between the removable front panel (touchscreen power, ON/OFF, E-stop) and the compartment, so the panel lifts off without tools.', modes: M3, links: ['Removable front control panel'] },
  { re: /^Conduit_|^Sensor_Power_Conduit|^Riser_|^Cable_Roof_Fan|^Chassis_Ground/, icon: 'cable', cat: 'Wiring', name: 'Conduits, risers + grounding', chips: [], fn: 'Protected cable runs from the compartment to the chamber sensors and roof fans, the cable glands, and the chassis grounding stud.', modes: M3, links: [] },
  { re: /^W_/, icon: 'cable', cat: 'Wiring', name: 'Wiring', chips: [], fn: 'Power and signal wiring inside the control compartment.', modes: [], links: [] },
  { re: /^Chamber_|^Compartment_|^Leg_|^Caster_|^Divider|^Side_Panel/, icon: 'box', cat: 'Construction', name: 'Dryer body (SS304)', chips: [['Size', '200 × 100 cm'], ['Height', '115 – 130 cm'], ['Casters', '8 × Ø10 cm locking']],
    fn: 'Food-grade stainless chamber and compartment with rock-wool insulation, on locking casters so it can be rolled into the sun.', modes: M3, links: [] },
];
export const infoFor = (name) => INFO.find((i) => i.re.test(name));

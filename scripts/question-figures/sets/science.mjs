// Science figures (UPCAT). Families are functions of the numbers in the file name; see ./science/*.mjs.
import * as ph from './science/physics.mjs'
import * as li from './science/life.mjs'
import { table } from './science/kit.mjs'

const out = {}
const add = (name, f) => { out[`diagrams/${name}.png`] = f }

// Mon-Thu come from the file name (tenths of an hour). Fri-Sun are chosen to give the keyed total, range or extreme day.
for (const [k, rest] of Object.entries({
  '19_49_61_41': [5.3, 8.8, 7.2], '25_39_68_20': [3.7, 8.2, 4.8], '30_19_44_47': [2.8, 3.9, 2.4], '30_21_27_68': [4.2, 5.9, 3.6], '37_35_51_21': [4.6, 4.9, 3.8],
  '40_56_65_55': [4.8, 7.3, 8.5], '43_56_85_69': [5.1, 3.0, 6.2], '53_36_83_50': [4.4, 6.8, 7.5], '73_39_84_47': [4.9, 8.5, 6.6], '82_49_89_38': [5.7, 7.4, 6.1],
})) add(`bar_screen_${k}`, li.bars([...k.split('_').map(v => v / 10), ...rest]))

for (const [m, b, r] of [[10, 40, 1000], [10, 70, 2000], [10, 70, 500], [20, 60, 1000], [20, 60, 500], [20, 70, 1000], [20, 70, 2000], [20, 80, 1000], [30, 60, 1000], [30, 60, 500], [30, 70, 2000], [40, 100, 1000], [40, 80, 1000]]) add(`heat_${m}_${b}_${r}`, ph.heat(m, b, r))
for (const [v, h] of [[100, 10], [100, 20], [100, 30], [40, 30], [40, 40], [60, 20]]) add(`fbd_${v}_${h}`, ph.fbd(v, h))
for (const [h, l] of [[0.5, 4], [0.5, 5], [0.5, 8], [1, 4], [1, 5], [1, 8], [1.5, 5], [2, 5]]) add(`incline_${h}_${l}`, ph.incline(h, l))
for (const [e, l] of [[1.5, 0.3], [1.5, 0.5], [2, 0.3], [2.5, 0.6], [3, 0.5]]) add(`lever_${e}_${l}`, ph.lever(e, l))
for (const s of [2, 5]) add(`pulley_${s}`, ph.pulley(s))
for (const s of [2, 3, 4]) add(`circuit_${s}`, ph.circuit(s))
for (const [m, k] of [[0.1, 80], [0.2, 40], [0.25, 40], [0.5, 10]]) add(`spring_${m}_${k}`, ph.spring(m, k))
for (const [t, m] of [[50, 48], [60, 18], [60, 60], [75, 45], [80, 24], [80, 48], [90, 30]]) add(`sol_${t}_${m}`, li.solubility(t, m))
for (const [w, z] of [[10, 5], [5, 5], [6, 4], [8, 3], [9, 2], [9, 3], [9, 5], [9, 6]]) add(`rxn_${w}_${z}`, li.reaction(w, z))
for (const b of [10000, 20000, 50000]) add(`pyr_${b}`, li.pyramid(b))
add('punnett_B', li.punnett('B', ['brown eyes (dominant)', 'blue eyes (recessive)']))
add('punnett_W', li.punnett('W', ["widow's peak (dominant)", 'straight hairline (recessive)']))
add('punnett_R', li.punnett('R'))
add('punnett_T', li.punnett('T'))

// The other three graphs never include a second shape that also fits the stem (e.g. no level or falling line beside "constant velocity").
add('dt_flat_1', ph.fourGraphs('d', ['flat', 'rising_line', 'rising_convex', 'rising_concave']))
add('dt_rising_line_2', ph.fourGraphs('d', ['rising_line', 'rising_convex', 'falling_curve', 'rising_concave']))
add('dt_rising_convex_3', ph.fourGraphs('d', ['rising_convex', 'flat', 'rising_concave', 'rising_line']))
add('vt_flat_1', ph.fourGraphs('v', ['rising_line', 'falling_line', 'rising_convex', 'flat']))
add('vt_rising_line_2', ph.fourGraphs('v', ['rising_concave', 'falling_curve', 'rising_line', 'rising_convex']))
add('vt_rising_concave_3', ph.fourGraphs('v', ['rising_line', 'rising_concave', 'flat', 'rising_convex']))
add('vt_falling_line_4', ph.fourGraphs('v', ['rising_line', 'flat', 'falling_line', 'rising_concave']))
add('vt_rising_convex_5', ph.fourGraphs('v', ['rising_convex', 'flat', 'rising_line', 'rising_concave']))

add('tab_dens_4', table('Three samples of the same substance', ['Sample', 'Mass (g)', 'Volume (cm³)'], [[1, 20, 5], [2, 40, 10], [3, 100, 25]]))
add('tab_rate', table('Three trials of the same reaction', ['Trial', 'Particle size', 'Temperature (°C)', 'Time to finish (s)'], [[1, 'large lumps', 25, 120], [2, 'fine powder', 25, 60], [3, 'fine powder', 45, 25]]))
add('tab_sol_18_24_48_55', table('Solubility of a solid in water', ['Temperature (°C)', 'Mass dissolved (g)'], [18, 24, 48, 55].map((g, i) => [20 * (i + 1), g])))

add('atm_1234', li.atmosphere())
add('car_ABCD', ph.car())
add('cell_WXYZ', li.cell())
add('cubes_float_mid_sink', ph.cubes())
add('door_ABCD', ph.door())
add('earth_WXYZ', li.earth())
add('electrolysis_nacl', li.electrolysis())
add('layers_ABC', ph.layers())
add('line_mongo', li.mungbean())
add('mitosis_WXYZ', li.mitosis())
add('moon_1234', li.moon())
add('pendulum_ABCDE', ph.pendulum())
for (const k of ['convergent', 'divergent', 'transform']) add(`plate_${k}`, li.plates(k))
add('press_ABC', ph.press())
add('refract_water_air', ph.refract())
add('river_ABCD', li.river())
add('thermo_EF', ph.thermo())
add('watercycle_PQRS', li.waterCycle())
add('wave_1', ph.wave(1, 'red'))
add('wave_1.5', ph.wave(1.5, 'label'))
add('web_rice', li.foodWeb())

export const figures = out

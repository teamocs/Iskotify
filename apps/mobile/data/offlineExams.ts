import type { ExamOption } from '../utils/targetExams'
import { canonicalizeRegion } from '../utils/region'

/**
 * The exams students pick most, bundled so the goal step works with no
 * connection. Ids, names and acronyms match tertiary_schools /
 * university_profiles (read 2026-12-23), so a pick made offline is the same
 * pick once the full catalog loads. No dates here: those only come from sync.
 */
const ROWS: [schoolId: string, name: string, acronym: string, exam: string, region: string][] = [
  ['university-of-the-philippines-diliman', 'University of the Philippines Diliman', 'UPD', 'UPCAT', 'NCR'],
  ['university-of-the-philippines-los-ba-os', 'University of the Philippines Los Baños', 'UPLB', 'UPCAT', 'Region IV-A (CALABARZON)'],
  ['university-of-the-philippines-manila', 'University of the Philippines Manila', 'UPM', 'UPCAT', 'NCR'],
  ['university-of-the-philippines-visayas', 'University of the Philippines Visayas', 'UPV', 'UPCAT', 'Region VI (Western Visayas)'],
  ['university-of-the-philippines-baguio', 'University of the Philippines Baguio', 'UPB', 'UPCAT', 'CAR'],
  ['university-of-the-philippines-cebu', 'University of the Philippines Cebu', 'UP Cebu', 'UPCAT', 'Region VII (Central Visayas)'],
  ['university-of-the-philippines-mindanao', 'University of the Philippines Mindanao', 'UPMin', 'UPCAT', 'Region XI (Davao)'],
  ['ateneo-de-manila-university', 'Ateneo de Manila University', 'ADMU', 'ACET', 'NCR'],
  ['de-la-salle-university', 'De La Salle University', 'DLSU', 'DCAT', 'NCR'],
  ['university-of-santo-tomas', 'University of Santo Tomas', 'UST', 'USTET', 'NCR'],
  ['polytechnic-university-of-the-philippines', 'Polytechnic University of the Philippines', 'PUP', 'PUPCET', 'NCR'],
  ['far-eastern-university', 'Far Eastern University', 'FEU', 'FEUCAT', 'NCR'],
  ['map-a-university', 'Mapúa University', 'MAPUA', 'MPASS', 'NCR'],
  ['mindanao-state-university-main-campus', 'Mindanao State University - Main Campus', 'MSU-Main', 'SASE', 'BARMM'],
  ['mindanao-state-university-iligan-institute-of-technology', 'Mindanao State University - Iligan Institute of Technology', 'MSU-IIT', 'MSU-SASE', 'Region X (Northern Mindanao)'],
  ['bicol-university-main-campus-daraga-legazpi', 'Bicol University - Main Campus (Daraga/Legazpi)', 'BU', 'BUCET', 'Region V (Bicol)'],
  ['central-luzon-state-university', 'Central Luzon State University', 'CLSU', 'CLSU-CAT', 'Region III (Central Luzon)'],
  ['benguet-state-university', 'Benguet State University', 'BSU', 'BSU-AT', 'CAR'],
  ['visayas-state-university', 'Visayas State University', 'VSU', 'VSUCAT', 'Region VIII (Eastern Visayas)'],
  ['xavier-university-ateneo-de-cagayan', 'Xavier University - Ateneo de Cagayan', 'XU', 'XU-CEE', 'Region X (Northern Mindanao)'],
  ['university-of-southeastern-philippines', 'University of Southeastern Philippines', 'USeP', 'USePAT', 'Region XI (Davao)'],
  ['western-mindanao-state-university', 'Western Mindanao State University', 'WMSU', 'WMSU-CET', 'Region IX (Zamboanga Peninsula)'],
]

export const OFFLINE_EXAMS: ExamOption[] = ROWS.map(([schoolId, schoolName, acronym, examAcronym, region], i) => ({
  schoolId, schoolName, acronym, examAcronym,
  examName: null, examMonth: null, region: canonicalizeRegion(region), province: null,
  // Keeps this list's order inside each group (orderExams sorts by rank).
  rankInProvince: i + 1,
  national: true, knownForCourses: [], prcTopCourses: [],
}))

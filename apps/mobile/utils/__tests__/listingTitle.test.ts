import { shortSectionName, titleParts } from '../listingTitle'

describe('titleParts', () => {
  it.each([
    ['UPCAT – University of the Philippines College Admission Test', 'UPCAT', 'University of the Philippines College Admission Test'],
    ['AdNU-CEA – Ateneo de Naga University College Entrance Admission Test', 'AdNU-CEA', 'Ateneo de Naga University College Entrance Admission Test'],
    ['CHED CoScho – Scholarship Program for Coconut Farmers and their Families', 'CHED CoScho', 'Scholarship Program for Coconut Farmers and their Families'],
    ['ELYU Iskolar — La Union Educational Assistance', 'ELYU Iskolar', 'La Union Educational Assistance'],
  ])('%s leads with the acronym', (title, lead, rest) => {
    expect(titleParts(title)).toEqual({ lead, rest })
  })

  it.each([
    'UPCAT 2026',
    'DOST-SEI Undergraduate Scholarship',
    'College Entrance Test — General Practice',
    'Provincial Scholarship Program — Province of Albay',
    'CHED ACEF-GIAHEP (Agricultural Competitiveness Enhancement Fund – Grants-in-Aid for Higher Education Program)',
    '',
  ])('%s stays whole', title => {
    expect(titleParts(title)).toEqual({ lead: title, rest: null })
  })
})

describe('shortSectionName', () => {
  it('drops only a closing aside', () => {
    expect(shortSectionName('Language Proficiency (English & Filipino)')).toBe('Language Proficiency')
    expect(shortSectionName('Mathematics')).toBe('Mathematics')
    expect(shortSectionName('(Untitled)')).toBe('(Untitled)')
  })
})

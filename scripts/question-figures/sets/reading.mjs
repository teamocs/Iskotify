// Reading figures: infographics, charts, notices, ads, comics, receipts (English and Filipino).
import { c } from '../base.mjs'
import { bars, lines, donut } from './reading/charts.mjs'
import { timetable, outline, memo, terms, receipt, label } from './reading/docs.mjs'
import * as ad from './reading/ads.mjs'
import * as comic from './reading/comics.mjs'

const F = {}
const fig = (n, html, mustContain) => { F[`figures/${n}.png`] = { html, mustContain } }

fig('va01', ad.va01, ['6.4 hrs', '2.1 hrs', '47 mins', '11%', '1,240', 'Central Luzon', 'self-reported', 'eight hours of sleep on a school night', 'schoolwork outside class', 'household chores'])
fig('va02', ad.va02, ['214 kg', '58%', '21%', '9 kg', 'sachet at bote', 'papel at karton', 'kada araw', 'Panloob na pagtatala ng paaralan'])

fig('va03', bars({ title: 'Average Weekly Paid Work Hours by Year Level', axis: 'Hours per week', max: 16, step: 4, color: c.blue, foot: ['Note: The data in this chart is fictional.'],
  data: [['Grade 11', 4], ['Grade 12', 7], ['1st year|college', 11], ['2nd year|college', 14]] }), ['Grade 11', 'Grade 12', '1st year college', '2nd year college', 'fictional', '14', '11'])

fig('va04', lines({ title: 'Students Who Read for Pleasure Every Week, 2021–2026', axis: 'Percent of students', years: [2021, 2022, 2023, 2024, 2025, 2026], min: 30, max: 60, step: 5, series: [
  { name: 'Private schools', vals: [52, 48, 44, 46, 49, 51], color: c.maroon, mark: 'square', side: 'aaaaaa', dx: [2, 6, 0, -5, -5, 0] },
  { name: 'Public schools', vals: [41, 38, 35, 39, 44, 48], color: c.blue, mark: 'dot', dash: '7 4', side: 'bbbbbb', dx: [-2, -6, 0, 7, 7, 3] },
] }), ['Public schools', 'Private schools', '41', '35', '48', '52', '44', '51', '2021', '2026'])

fig('va05', lines({ title: 'Gumagamit ng Internet Ayon sa Edad, 2020–2026', axis: 'Bahagdan ng pangkat (%)', h: 330, years: [2020, 2021, 2022, 2023, 2024, 2025, 2026], min: 0, max: 100, step: 20, series: [
  { name: '15-24', vals: [71, 74, 77, 80, 83, 86, 89], color: c.blue, mark: 'dot', side: 'aaaaaaa' },
  { name: '25-44', vals: [48, 52, 57, 61, 66, 70, 74], color: c.green, mark: 'tri', dash: '8 4', side: 'bbbbbbb', dx: [2, 4, 4, 4, 4, 4, 2] },
  { name: '45 pataas', vals: [19, 22, 25, 28, 31, 33, 36], color: c.maroon, mark: 'square', dash: '3 4', side: 'aaaaaaa' },
] }), ['15-24', '25-44', '45 pataas', '89', '74', '36', '48', '2020', '2026'])

fig('va06', donut({ title: 'How Students Discover New Music', sub: 'Main source named by each respondent', center: ['900', 'responses'], big: 24, slices: [['Short-form|video', 46, '#8c2f39'], ['Friends|and family', 24, '#1e5f8c'], ['Streaming|playlists', 22, '#2f6b4a'], ['Radio', 8, '#8a4b08']] }),
  ['46%', '24%', '22%', '8%', '900 responses', 'Short-form video', 'Friends and family', 'Streaming playlists', 'Radio'])

fig('va07', timetable({ title: 'Weekly Review Class Timetable', sub: 'Batch A, Room 204', widths: [17, 27.6, 27.6, 27.8], head: ['Day', '9:00–10:30', '10:45–12:15', '1:00–2:30'], note: ['Late entry is not allowed.'], accent: '#23407c', rows: [
  ['Mon', 'Algebra', 'Reading', 'Science'], ['Tue', 'Geometry', 'Vocabulary', 'Science'], ['Wed', 'Statistics', 'Reading', 'Filipino'], ['Thu', 'Word problems', 'Grammar', 'Science'], ['Fri', 'Mock exam', 'Mock exam', 'Review of results']] }),
  ['Batch A', 'Room 204', 'Late entry is not allowed', '9:00–10:30', '10:45–12:15', '1:00–2:30', 'Filipino', 'Word problems', 'Review of results', 'Grammar'])

fig('va08', timetable({ title: 'Lingguhang Pagsasanay ng Koponan sa Volleyball', sub: 'Iskedyul para sa lahat ng manlalaro', widths: [25, 25, 25, 25], accent: '#1c5c3a', size: 13.5, head: ['Araw', 'Umaga|6:00–7:00', 'Hapon|4:00–5:30', 'Hapon|5:30–7:00'], note: ['Sapilitan ang video review.'], rows: [
  ['Lunes', 'Takbo at stretching', 'Pagsasanay sa serve', 'Depensa at pasa'], ['Martes', 'Pahinga', 'Lakas at kondisyon', 'Video review'], ['Miyerkules', 'Takbo at stretching', 'Pagsasanay sa serve', 'Spike at block'], ['Huwebes', 'Pahinga', 'Lakas at kondisyon', 'Depensa at pasa'], ['Biyernes', 'Takbo at stretching', 'Buong laro', 'Buong laro'], ['Sabado', 'Palaro sa labas', 'Pahinga', 'Pahinga']] }),
  ['Takbo at stretching', 'Pagsasanay sa serve', 'Lakas at kondisyon', 'Video review', 'Buong laro', 'Palaro sa labas', 'Sapilitan ang video review', '4:00–5:30'])

fig('va09', outline({ tag: 'Outline', title: 'Digital Wellbeing', parts: [['Attention and the Feed', 'Infinite scroll', 'Notifications'], ['Measuring Use', 'Screen-time reports', 'Self-reported diaries', 'Sleep tracking'], ['Interventions', 'App limits', 'Grayscale mode', 'School policies', 'Phone-free hours at home']] }),
  ['Digital Wellbeing', 'Attention and the Feed', 'Infinite scroll', 'Notifications', 'Measuring Use', 'Screen-time reports', 'Self-reported diaries', 'Sleep tracking', 'Interventions', 'App limits', 'Grayscale mode', 'School policies'])

fig('vb01', ad.vb01, ['Carry Less. Waste Less.', 'NEW', '400 refills a year', 'Zero single-use plastic', '84 campuses nationwide', 'Reusable tumbler'])
fig('vb02', ad.vb02, ['Pass on the First Try', '12,000 items', 'Adaptive drills', 'Used by 40,000 students', 'TOP RATED', 'Seven days free. No card required.', 'subscription'])

fig('vb03', label({ front: ad.noodleFront, accent: '#b3261e', facts: [['Serving size', '56 g'], ['Servings per pack', '4']], rows: [['Calories', '112'], ['Total fat', '1 g'], ['Sodium', '640 mg'], ['Total carbohydrates', '23 g'], ['Protein', '4 g']],
  ingredients: 'Wheat flour, water, palm oil, salt, garlic powder, 0.1% sodium benzoate (as a preservative).', dirTitle: 'Cooking instructions', directions: ['Soak the noodles in boiling water for two minutes. Soak longer if softer noodles are desired.', 'Drain, mix in the seasoning, and serve.'] }),
  ['56 g', '640 mg', '112', '4 g', '23 g', 'Net weight 224 g', 'sodium benzoate', 'palm oil', 'garlic powder', 'two minutes', 'Soak longer if softer noodles are desired'])

fig('vb04', label({ front: ad.drinkFront, accent: '#155e4b', facts: [['Serving size', '1 can (240 mL)'], ['Servings per can', '1']], rows: [['Calories', '110'], ['Sodium', '95 mg'], ['Total sugars', '26 g'], ['Vitamin B6', '2 mg'], ['Caffeine', '160 mg']],
  ingredients: 'Carbonated water, sugar, citric acid, natural citrus flavour, caffeine, vitamin B6.', dirTitle: 'Instructions', directions: ['Serve chilled. Do not shake before opening.', 'Not recommended for children or for people who are sensitive to caffeine.'] }),
  ['240 mL', '160 mg', '95 mg', '26 g', '110', 'Carbonated water, sugar', 'Vitamin B6', 'Not recommended for children', 'sensitive to caffeine', 'Servings per can 1'])

fig('vb05', memo({ office: 'Senior High School Department', sign: 'The Academic Coordinator', lines: [['To', 'All Senior High School Advisers'], ['From', 'The Academic Coordinator'], ['Date', '12 August'], ['Subject', 'Consent Forms for the Work Immersion'], ['Priority', 'High']], paras: [
  'Signed consent forms for the work immersion must be submitted on or before 25 August. Forms may be handed in at this office in person or through the section representative.',
  'A student whose form arrives after this date will be assigned to the alternative on-campus activity. No appeal will be entertained.',
  'Every form must bear the guardian’s signature and contact number. Incomplete forms count as not submitted.'] }),
  ['25 August', '12 August', 'section representative', 'alternative on-campus activity', 'No appeal will be entertained', 'guardian’s signature and contact number', 'count as not submitted', 'From: The Academic Coordinator', 'Priority: High'])

fig('vb06', terms({ brand: 'Kahon Online Shop', title: 'Terms and Conditions', intro: 'Placing an order means that the buyer accepts these terms.', sections: [
  ['Payment and Prices', 'All orders are prepaid. Prices may change without prior notice.'],
  ['Shipping', 'The seller selects the courier and the packaging. The seller warrants every item against damage that occurs during transit, including damage found when the parcel is opened. For all other claims, the seller’s liability ends once the courier confirms delivery.'],
  ['Changes and Cancellations', 'The buyer must send written notice at least three working days before the shipping date. A processing fee applies to every change or cancellation.'],
  ['Returns', 'An item may be returned within seven days of receipt if it is unopened. The buyer pays for return shipping unless the item is defective.']] }),
  ['prepaid', 'Prices may change without prior notice', 'selects the courier', 'during transit', 'liability ends once the courier confirms delivery', 'at least three working days before the shipping date', 'processing fee', 'within seven days of receipt', 'unopened', 'unless the item is defective'])

fig('vb07', comic.vb07, ['Who’s in?', 'Four hours later, three people reacted.', '👍 👍 👍', 'who is actually coming?', 'The same two people who always come'])
fig('vb08', comic.vb08, ['Bisita Ano ang ibig sabihin', 'Ba, bababa ba?', 'Bababa.', 'Walong pantig', 'nagkaintindihan', 'Ikaanim na palapag', 'Estudyante sa loob'])
fig('vb09', ad.vb09, ['Saturday, 18 October', '6:00 to 10:00 AM', 'Guagua river landing', 'Gloves, sacks and drinking water', 'Community service hours', '200 slots only', 'barangay hall', 'on or before 15 October'])

fig('vb10', receipt({ shop: 'Kanto Brew Cafe', place: 'San Fernando, Pampanga', meta: [['Order No.', 'A-1183'], ['Date', '14 Sept 2026'], ['Time', '3:24 PM'], ['Cashier', 'Mavi']], cols: ['ITEM', 'AMOUNT'], items: [['2 Iced Spanish Latte', '', 'P300.00'], ['1 Ube Cheesecake', '', 'P180.00'], ['1 Tuna Pesto Pasta', '', 'P165.00'], ['1 Bottled Water', '', 'P35.00']],
  totals: [['Subtotal', 'P680.00'], ['Student discount (10%)', '-P68.00'], ['AMOUNT DUE', 'P612.00', 1]], foot: ['Refills are free within two hours', 'of purchase.', 'Thank you!'] }),
  ['A-1183', 'Mavi', '2 Iced Spanish Latte P300.00', '1 Ube Cheesecake P180.00', 'P165.00', '1 Bottled Water P35.00', 'Subtotal P680.00', '-P68.00', 'AMOUNT DUE P612.00', 'free within two hours'])

fig('vc01', bars({ title: 'How Grade 11 Students Get to School', axis: 'Percent of students', unit: '%', max: 40, step: 10, color: '#1c5c3a', foot: ['Survey of 900 Grade 11 students. Each student named one main mode.'],
  data: [['Walking', 38], ['Tricycle', 27], ['Jeepney', 19], ['Family|vehicle', 11], ['Bicycle', 5]] }), ['38%', '27%', '19%', '11%', '5%', 'Walking', 'Tricycle', 'Jeepney', 'Family vehicle', 'Bicycle', '900'])

fig('vc02', lines({ title: 'Bilang ng Kasapi sa Tatlong Samahan, 2021–2026', axis: 'Bilang ng kasapi', h: 370, years: [2021, 2022, 2023, 2024, 2025, 2026], min: 30, max: 100, step: 10, series: [
  { name: 'Samahang Agham', vals: [42, 46, 51, 70, 80, 88], color: c.blue, mark: 'dot', side: 'bbbaaa', dx: [2, 3, 6, -9, -7, -3] },
  { name: 'Samahang Sining', vals: [70, 66, 66, 55, 49, 44], color: c.maroon, mark: 'square', dash: '8 4', side: 'aaabbb', dx: [2, 2, 0, -3, -4, 0] },
  { name: 'Samahang Palakasan', vals: [55, 58, 60, 59, 61, 62], color: c.green, mark: 'tri', dash: '3 4', side: 'bbbaaa', dx: [0, 0, -9, 9, 0, 0] },
] }), ['Samahang Agham', 'Samahang Sining', 'Samahang Palakasan', '88', '44', '62', '42', '70', '55', '51', '60', '49'])

fig('vc03', donut({ title: 'Saan Napupunta ang Lingguhang Baon?', sub: 'Karaniwang paggasta ng mga mag-aaral', center: ['Lingguhang', 'baon'], slices: [['Pagkain|sa kantina', 41, '#8c2f39'], ['Pamasahe', 24, '#1e5f8c'], ['Load|at datos', 18, '#2f6b4a'], ['Gamit sa|proyekto', 11, '#8a4b08'], ['Naiipon', 6, '#54307f']] }),
  ['41%', '24%', '18%', '11%', '6%', 'Pagkain sa kantina', 'Pamasahe', 'Load at datos', 'Gamit sa proyekto', 'Naiipon'])

fig('vc04', ad.vc04, ['9', '62%', '3 mins', '18%', 'median time to first reply', '1,050', 'self-reported', 'posted only in a group chat'])

fig('vc05', memo({ office: 'Senior High School', sign: 'Office of Student Affairs', lines: [['To', 'All Grade 11 and Grade 12 class advisers'], ['From', 'Office of Student Affairs'], ['Date', '18 August 2026'], ['Subject', 'Staggered Canteen Schedule']], paras: [
  'Beginning 25 August 2026, the canteen will follow a staggered lunch schedule. Grade 11 sections will be served from 11:30 to 12:00, and Grade 12 sections from 12:00 to 12:30.',
  'On or before 22 August, please read this notice in class and post a copy on your section board. Students who come to the counter outside their window will be asked to return during their assigned time.',
  'The change follows a study conducted in July, which found that students waited in line for an average of nineteen minutes. The Office will review the arrangement after four weeks and will consult the class presidents before making any further change.'] }),
  ['All Grade 11 and Grade 12 class advisers', '18 August 2026', '25 August 2026', '11:30 to 12:00', '12:00 to 12:30', '22 August', 'section board', 'July', 'nineteen minutes', 'after four weeks', 'class presidents', 'staggered'])

fig('vc06', terms({ brand: 'Bagong Tala Youth Scholarship Grant', title: 'Terms and Conditions', intro: 'Please read before signing the application form.', sections: [
  ['Eligibility', 'An applicant must have a general average of at least 88 in Grade 11. A student may hold only one scholarship or grant at a time.'],
  ['Grant Amount', 'The grant is a one-time amount of PHP 12,000, released in two halves: the first upon approval, and the second upon submission of the first-semester report card. It may be used for tuition, school supplies and examination fees. It does not cover transportation or review-centre fees.'],
  ['Maintaining the Grant', 'A grantee must keep a general average of at least 85. A lower average, or more than five unexcused absences in one semester, will suspend the second release.'],
  ['Return of Funds', 'Money already released need not be returned, except when the documents submitted are found to be falsified.'],
  ['Application', 'Submit the application form, the Grade 11 report card and one recommendation letter on or before 30 September. Incomplete applications will not be evaluated.']] }),
  ['at least 88', 'only one scholarship or grant at a time', 'PHP 12,000', 'first-semester report card', 'transportation or review-centre fees', 'at least 85', 'more than five unexcused absences', 'falsified', '30 September', 'Incomplete applications will not be evaluated', 'recommendation letter'])

fig('vc07', ad.vc07, ['Setyembre 26, Sabado', '8:00 n.u. hanggang 12:00 n.t.', 'Silid-aklatan ng paaralan', 'Grade 11 at Grade 12', 'Tatlumpung upuan lamang', 'unang dating, unang silbi', 'Magpalista hanggang Setyembre 22', 'sariling kuwaderno', 'Libreng Palihan sa Pagsulat'])

fig('vc08', timetable({ title: 'Mock College Entrance Examination', sub: 'Schedule for examination day', widths: [14, 34, 25, 27], accent: '#54307f', head: ['Start', 'Activity', 'Room', 'Proctor'], note: ['Bring two pencils and a valid ID.', 'Latecomers are admitted only until 7:40.'], rows: [
  ['7:15', 'Registration', 'Lobby', '—'], ['7:45', 'Language Proficiency', 'Room 201', 'Mr. Sy'], ['8:15', 'Reading Comprehension', 'Room 201', 'Ms. Diaz'], ['8:55', 'Break', 'Quadrangle', '—'], ['9:15', 'Science', 'Room 203', 'Ms. Ocampo'], ['9:40', 'Mathematics', 'Room 203', 'Mr. Sy'], ['10:10', 'Answer review', 'Room 201', 'Ms. Diaz'], ['11:00', 'Dismissal', 'Lobby', '—']] }),
  ['7:15 Registration Lobby', '7:45 Language Proficiency', '8:15 Reading Comprehension', '8:55 Break', '9:15 Science Room 203 Ms. Ocampo', '9:40 Mathematics', '10:10 Answer review', '11:00 Dismissal Lobby', 'only until 7:40', 'Bring two pencils'])

fig('vc09', comic.vc09, ['The plan', 'Saturday, four hours, no phones. We finish this reviewer!', 'Hour one', 'group name', 'And a logo!', 'Hour three', 'shirts', 'Hour four', 'We have covered one page.', 'It is a very good logo, though.'])

fig('vc10', receipt({ shop: 'Aral-Gamit Supplies', place: 'Apalit, Pampanga', meta: [['Resibo Blg.', '0472'], ['Petsa', 'Agosto 29, 2026'], ['Oras', '4:12 n.h.'], ['Kahera', 'Liza']], cols: ['AYTEM', 'HALAGA'], items: [['Kuwaderno x3', '', '135.00'], ['Bolpen x5', '', '75.00'], ['Panuntunang plastik x1', '', '28.00'], ['Papel na pang-grap x1', '(1 pakete, 50 piraso)', '62.00']],
  totals: [['KABUUAN', '300.00', 1], ['Ibinayad', '500.00'], ['Sukli', '200.00']], foot: ['May palitan sa loob ng pitong araw,', 'dala ang resibo.', 'Walang palitan para sa mga bolpen.', 'Salamat po!'] }),
  ['Kuwaderno x3 135.00', 'Bolpen x5 75.00', 'Panuntunang plastik x1 28.00', '62.00', 'KABUUAN 300.00', '500.00', '200.00', 'pitong araw', 'Walang palitan para sa mga bolpen', 'Kahera', 'Oras', 'Resibo Blg.'])

fig('vc11', ad.vc11, ['No Notifications.', 'quiet place to study', 'Phone lockers at the door', '6:00 AM to 11:00 PM', 'Free brewed coffee after the second hour', 'Student rate: PHP 60 per hour'])

fig('vc12', outline({ tag: 'Balangkas ng Talumpati', title: 'Ang Wikang Filipino sa Agham', parts: [['Panimula', 'Isang tanong sa madla', 'Layunin ng talumpati'], ['Kalagayan Ngayon', 'Wika sa silid-aralan', 'Wika sa pananaliksik'], ['Mga Balakid', 'Kakulangan ng salin', 'Kakaunting katawagang pang-agham', 'Pag-aalinlangan ng ilang guro'], ['Mga Hakbang', 'Pagsasanay ng guro', 'Pagsasalin ng mga aklat', 'Pagsulat ng jornal', 'Pagbuo ng glosaryo'], ['Wakas', 'Panawagan sa madla']] }),
  ['Balangkas ng Talumpati', 'Isang tanong sa madla', 'Kalagayan Ngayon', 'Wika sa silid-aralan', 'Wika sa pananaliksik', 'Mga Balakid', 'Kakulangan ng salin', 'Mga Hakbang', 'Pagsasanay ng guro', 'Pagsulat ng jornal', 'Wakas', 'Panawagan sa madla'])

export const figures = F

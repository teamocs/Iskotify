import { notificationRoute } from '../notificationRoute'

describe('notificationRoute', () => {
  it.each([
    ['daily-practice', 4, '/practice/due'],
    ['daily-practice', 0, '/(tabs)'],
    ['weekly-weak-areas', 0, '/(tabs)/progress'],
    ['exam-7d-upcat', 0, '/listings/upcat'],
    ['deadline-1d-dost-sei-2027', 0, '/listings/dost-sei-2027'],
    ['note-reminder-ab-12', 0, '/notes/ab-12'],
    ['something-else', 3, null],
  ])('%s with %i due opens %s', (id, due, route) => {
    expect(notificationRoute(id, due)).toBe(route)
  })
})

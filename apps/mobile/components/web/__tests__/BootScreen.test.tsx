import fs from 'fs'
import path from 'path'
import { render, screen } from '@testing-library/react-native'
import { BootScreen } from '../BootScreen'

// It renders outside ThemeProvider; the shared mock would hide a useTheme call.
jest.mock('../../../theme/ThemeContext', () => ({
  useTheme: () => { throw new Error('useTheme must be used within ThemeProvider') },
}))

// The web's first paint is the static HTML, long before the JavaScript on slow data.
describe('BootScreen', () => {
  it('says what is happening, and draws without requesting an image', () => {
    render(<BootScreen />)
    expect(screen.getByText('Getting Iskotify ready')).toBeTruthy()
    const src = fs.readFileSync(path.join(__dirname, '../BootScreen.tsx'), 'utf8')
    expect(src).not.toMatch(/<Image|\.png/)
  })

  it('moves by CSS in the page head: every animated id has its rule there', () => {
    const { UNSAFE_root } = render(<BootScreen />)
    const html = fs.readFileSync(path.join(__dirname, '../../../app/+html.tsx'), 'utf8')
    for (const id of ['boot-bar', 'boot-hint']) {
      expect(UNSAFE_root.findAll((n: { props: { nativeID?: string } }) => n.props.nativeID === id).length).toBeGreaterThan(0)
      expect(html).toContain(`#${id} {`)
    }
  })

  it('the page head asks for the database engine early, from the path the app loads it from', () => {
    const html = fs.readFileSync(path.join(__dirname, '../../../app/+html.tsx'), 'utf8')
    const open = fs.readFileSync(path.join(__dirname, '../../../db/web/openWebDatabase.ts'), 'utf8')
    expect(html).toContain('rel="preload" href="/sql-wasm.wasm"')
    expect(open).toContain("locateFile: () => '/sql-wasm.wasm'")
  })
})

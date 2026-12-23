import { Text } from 'react-native'
import { render, screen } from '@testing-library/react-native'
import { AfterStart, AppReadyContext } from '../AfterStart'

it('mounts the page only once launch is done, so its first read finds the restored data', () => {
  const read = jest.fn()
  const Page = () => { read(); return <Text>Form</Text> }
  const tree = (ready: boolean) => (
    <AppReadyContext.Provider value={ready}><AfterStart><Page /></AfterStart></AppReadyContext.Provider>
  )
  const { rerender } = render(tree(false))
  expect(read).not.toHaveBeenCalled()
  rerender(tree(true))
  expect(screen.getByText('Form')).toBeTruthy()
})

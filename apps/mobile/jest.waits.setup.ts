import { configure } from '@testing-library/react-native'

// findBy and waitFor give up after 1s by default. The shared CI runner is
// several times slower than a laptop, so a page that loads in steps can need
// longer. This is a ceiling: a passing test never waits for it.
configure({ asyncUtilTimeout: 5000 })

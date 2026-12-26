const { AndroidConfig, withAndroidColors, withAndroidStyles } = require('expo/config-plugins')

const NAME = 'colorAccent'

/**
 * The accent Android draws itself: the text cursor, selection handles and the
 * buttons of system dialogs. Expo only sets `colorPrimary` (app.json
 * `primaryColor`), and AppCompat's own accent is teal.
 */
module.exports = function withAndroidAccent(config, { color }) {
  config = withAndroidColors(config, c => {
    c.modResults = AndroidConfig.Colors.assignColorValue(c.modResults, { name: NAME, value: color })
    return c
  })
  return withAndroidStyles(config, c => {
    c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, {
      add: true,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
      name: NAME,
      value: `@color/${NAME}`,
    })
    return c
  })
}

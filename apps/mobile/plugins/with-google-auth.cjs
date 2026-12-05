const { withAppDelegate } = require('expo/config-plugins');

function googleUrlHandler(contents) {
  if (contents.includes('GIDSignIn.sharedInstance.handle(url)'))
    return contents;
  const appDelegate = /^class AppDelegate: ExpoAppDelegate[^\n]*\{$/m;
  if (!appDelegate.test(contents))
    throw new Error('Google sign-in requires the standard Expo AppDelegate.');
  return contents
    .replace('import Expo', 'import Expo\ninternal import GoogleSignIn')
    .replace(
      appDelegate,
      (declaration) => `${declaration}
  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return GIDSignIn.sharedInstance.handle(url) || super.application(app, open: url, options: options)
  }
`,
    );
}

// Expo's scene delegate forwards both cold and warm URL events to this override.
module.exports = (config) =>
  withAppDelegate(config, (value) => {
    if (value.modResults.language !== 'swift')
      throw new Error('Google sign-in requires a Swift AppDelegate.');
    value.modResults.contents = googleUrlHandler(value.modResults.contents);
    return value;
  });
module.exports.googleUrlHandler = googleUrlHandler;

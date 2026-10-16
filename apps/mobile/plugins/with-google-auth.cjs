const { withAppDelegate } = require('expo/config-plugins');

function googleUrlHandler(contents) {
  if (contents.includes('GIDSignIn.sharedInstance.handle(url)'))
    return contents;
  const forwarding =
    'return super.application(app, open: url, options: options)';
  if (!contents.includes(forwarding))
    throw new Error(
      'Google sign-in requires the standard Expo Swift URL handler.',
    );
  return contents
    .replace('import Expo', 'import Expo\nimport GoogleSignIn')
    .replace(
      forwarding,
      'return GIDSignIn.sharedInstance.handle(url) || super.application(app, open: url, options: options)',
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

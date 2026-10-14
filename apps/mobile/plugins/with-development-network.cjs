const { withAndroidManifest } = require('expo/config-plugins');

// The isolated backend is loopback HTTP via adb reverse. Production app config
// never includes this plugin; validateApiOrigin still rejects public HTTP hosts.
module.exports = function withDevelopmentNetwork(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (application) application.$['android:usesCleartextTraffic'] = 'true';
    return config;
  });
};

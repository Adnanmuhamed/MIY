/**
 * Adds what app.json cannot hold. Android needs a Google Maps key for the map in real builds
 * (Expo Go has its own). Restrict that key to this app's package and signing certificate.
 */
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_ANDROID_KEY;
  // Google returns to the iPhone app through its client ID written backwards.
  const google = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const iosUrlScheme = google?.split('.').reverse().join('.');
  return {
    ...config,
    plugins: [
      ...config.plugins,
      ...(iosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme }]] : []),
      ['react-native-maps', key ? { androidGoogleMapsApiKey: key } : {}],
    ],
    extra: { ...config.extra, hasAndroidMap: !!key },
  };
};

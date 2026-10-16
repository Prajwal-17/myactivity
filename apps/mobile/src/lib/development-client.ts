import Constants from 'expo-constants';

// The internal APK bundles release JS so it needs no Metro. Its explicit Dev
// identity may use local email entry; the backend must still enable isolated mode.
export const developmentClient =
  __DEV__ || Constants.expoConfig?.extra?.developmentBuild === true;

/* global __dirname */
const path = require('node:path');

const sourceDirectory = path.join(__dirname, 'src') + path.sep;

module.exports = function (api) {
  api.cache(true);

  return {
    presets: ['babel-preset-expo'],
    overrides: [
      {
        // Keep React Native's bootstrap modules out of NativeWind's import rewrite.
        test: (filename) => filename?.startsWith(sourceDirectory),
        presets: ['nativewind/babel'],
      },
    ],
    plugins: ['react-native-worklets/plugin'],
  };
};

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 3D köyün modelleri (assets/models)
config.resolver.assetExts.push('glb');

module.exports = config;

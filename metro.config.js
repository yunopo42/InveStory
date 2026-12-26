const path = require('path');

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 3D köyün modelleri (assets/models)
config.resolver.assetExts.push('glb');

// `require('three')` ile gelen three.cjs, telefonda olmayan `process.emitWarning`'i çağırıp uygulamayı
// açılışta düşürüyor. @react-three/fiber telefonda böyle çağırdığı için hep modül sürümü verilir.
const three = path.join(path.dirname(require.resolve('three')), 'three.module.js');

config.resolver.resolveRequest = (context, moduleName, platform) =>
  moduleName === 'three'
    ? { type: 'sourceFile', filePath: three }
    : context.resolveRequest(context, moduleName, platform);

module.exports = config;

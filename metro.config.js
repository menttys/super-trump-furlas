const path = require('path')
const { getDefaultConfig: getRNConfig, mergeConfig } = require('@react-native/metro-config')
const { getDefaultConfig: getExpoConfig } = require('expo/metro-config')

const config = mergeConfig(getRNConfig(__dirname), getExpoConfig(__dirname))

// Resolved here rather than by Expo's tsconfig paths support
config.resolver.resolveRequest = (context, moduleName, platform) =>
  context.resolveRequest(
    context,
    moduleName.startsWith('@/') ? path.join(__dirname, 'src', moduleName.slice(2)) : moduleName,
    platform
  )

module.exports = config

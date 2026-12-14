const baseAppJson = require('./app.json');

module.exports = ({ config }) => {
  const baseExpo = (baseAppJson && baseAppJson.expo) || config || {};
  const rawVariant = String(process.env.EXPO_PUBLIC_APP_VARIANT || 'customer').trim().toLowerCase();
  const appVariant = rawVariant === 'partner' ? 'partner' : rawVariant === 'all' ? 'all' : 'customer';
  const isPartnerApp = appVariant === 'partner';

  return {
    ...baseExpo,
    name: isPartnerApp ? 'SETU Partner' : 'SETU',
    slug: baseExpo.slug || 'SETU1',
    scheme: isPartnerApp ? 'setupartner' : 'setu',
    ios: {
      ...(baseExpo.ios || {}),
      bundleIdentifier: isPartnerApp ? 'com.setu.partner' : (baseExpo.ios?.bundleIdentifier || 'com.setu.bhopal'),
      infoPlist: {
        ...(baseExpo.ios?.infoPlist || {}),
        NSCameraUsageDescription: isPartnerApp
          ? 'SETU Partner uses the camera to upload KYC documents, site progress photos, and completed job proof.'
          : baseExpo.ios?.infoPlist?.NSCameraUsageDescription,
        NSLocationWhenInUseUsageDescription: isPartnerApp
          ? 'SETU Partner uses your location to match nearby customer bookings and 15-minute urgent service leads.'
          : baseExpo.ios?.infoPlist?.NSLocationWhenInUseUsageDescription,
      },
    },
    android: {
      ...(baseExpo.android || {}),
      package: isPartnerApp ? 'com.setu.partner' : (baseExpo.android?.package || 'com.setu.bhopal'),
    },
    extra: {
      ...(baseExpo.extra || {}),
      appVariant,
    },
  };
};

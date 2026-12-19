// SETU 3D Official Logos loaded as cacheable static PNG assets (keeps base64 PNG bytes out of index.js bundle)

export const SETU_LOGO_HI = require('../../assets/setu-logo-hi.png');
export const SETU_LOGO_EN = require('../../assets/setu-logo-en.png');

export const getSetuLogo = (lang: string) => {
  return lang === 'hi' ? SETU_LOGO_HI : SETU_LOGO_EN;
};

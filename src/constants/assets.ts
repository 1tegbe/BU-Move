export const KEKE_IMAGE = require('../assets/images/keke_vehicle_icon_1795940961765.jpg');

const DRIVER_AVATARS: Record<string, number> = {
  'drv-samuel': require('../assets/images/driver_samuel_1795940962538.jpg'),
  'drv-chinedu': require('../assets/images/driver_chinedu_1795940962941.jpg'),
  'drv-funke': require('../assets/images/driver_funke_1795940962355.jpg'),
};

export function getDriverAvatar(driverId?: string | null): number {
  if (driverId && DRIVER_AVATARS[driverId]) {
    return DRIVER_AVATARS[driverId];
  }
  return DRIVER_AVATARS['drv-samuel'];
}

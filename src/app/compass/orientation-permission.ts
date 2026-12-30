/** Some browsers need permission first. On iPhone and iPad, only a request made directly from a tap can succeed. */
export async function requestOrientationPermission(): Promise<boolean> {
  const orientationEvent = (
    globalThis as { DeviceOrientationEvent?: { requestPermission?: () => Promise<PermissionState> } }
  ).DeviceOrientationEvent;
  if (!orientationEvent?.requestPermission) {
    return true;
  }
  try {
    return (await orientationEvent.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

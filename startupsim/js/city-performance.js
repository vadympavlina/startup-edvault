// Ці налаштування впливають лише на малювання, не на час у симуляторі.
export function graphicsMode(preference, device, slow = false) {
  if (preference === 'flat' || preference === 'detail' || preference === 'eco') return preference;
  const limited = device.hardwareConcurrency <= 4 || device.deviceMemory <= 4 || device.connection?.saveData;
  return limited || slow ? 'eco' : 'detail';
}

export function frameBudget(mode, running, reduced, panel, slow) {
  if (!running || reduced || panel || mode === 'flat') return 0;
  if (mode === 'eco') return slow ? 250 : 125;
  return 1000 / 24;
}

export function surfaceSize(width, ratio, mode) {
  const cap = mode === 'detail' ? 1440 : 960;
  return Math.min(cap, Math.max(640, Math.round((width * ratio) / 8) * 8));
}

import type { ControllerRotation } from './protocol';

const HALF_DEG_TO_RAD = Math.PI / 360;

export function eulerToQuaternion(
  alphaDeg: number,
  betaDeg: number,
  gammaDeg: number,
): ControllerRotation {
  const halfAlpha = alphaDeg * HALF_DEG_TO_RAD;
  const halfBeta = betaDeg * HALF_DEG_TO_RAD;
  const halfGamma = gammaDeg * HALF_DEG_TO_RAD;
  const cA = Math.cos(halfAlpha);
  const sA = Math.sin(halfAlpha);
  const cB = Math.cos(halfBeta);
  const sB = Math.sin(halfBeta);
  const cG = Math.cos(halfGamma);
  const sG = Math.sin(halfGamma);
  return {
    x: cA * sB * cG - sA * cB * sG,
    y: cA * cB * sG + sA * sB * cG,
    z: sA * cB * cG + cA * sB * sG,
    scalar: cA * cB * cG - sA * sB * sG,
  };
}

export async function requestSensorPermission(): Promise<boolean> {
  const eventClass = DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<string>;
  };
  if (typeof eventClass.requestPermission === 'function') {
    try {
      return (await eventClass.requestPermission()) === 'granted';
    } catch {
      return false;
    }
  }
  return true;
}

export class OrientationRecorder {
  private samples: ControllerRotation[] = [];
  private recording = false;
  private readonly maxSamples: number;
  private readonly listener = (event: DeviceOrientationEvent) => {
    if (!this.recording) return;
    if (event.alpha == null || event.beta == null || event.gamma == null) return;
    if (this.samples.length >= this.maxSamples) return;
    this.samples.push(eulerToQuaternion(event.alpha, event.beta, event.gamma));
  };

  constructor(maxSamples: number) {
    this.maxSamples = maxSamples;
  }

  start(): void {
    this.samples = [];
    this.recording = true;
    window.addEventListener('deviceorientation', this.listener);
  }

  stop(): ControllerRotation[] {
    this.recording = false;
    window.removeEventListener('deviceorientation', this.listener);
    return this.samples;
  }
}

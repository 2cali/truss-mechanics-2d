# truss-mechanics-2d

Zero-dependency TypeScript helper for evaluating axial tension/compression, slenderness-based Euler buckling, and transverse impact bending in 2D physics games (`Rapier2D`, `Box2D`, `Matter.js`).

Developed by [2cali studios](https://2cali.com).

## Quick Example

```ts
import { evaluateBarLoad, MaterialProfile } from './src/index';

const TIMBER: MaterialProfile = {
  stiffness: 60_000,
  damping: 2_100,
  maxForceN: 11_500,
  referenceBuckleLengthM: 2.3,
  tensionOnly: false,
};

const result = evaluateBarLoad({
  material: TIMBER,
  restLengthM: 2.8,
  currentLengthM: 2.74,
  relativeVelocityMps: -0.15,
  horizontalCosine: 0.72,
  transverseShockN: 450,
});

console.log(result.stressRatio, result.failed, result.failureMode);

```ts
export type FailureMode =
  | 'TENSION_SNAP'
  | 'EULER_BUCKLING'
  | 'BENDING_MOMENT'
  | 'IMPACT_SHEAR';

export interface MaterialProfile {
  stiffness: number;
  damping: number;
  maxForceN: number;
  referenceBuckleLengthM: number;
  tensionOnly?: boolean;
}

export interface BarSampleInput {
  material: MaterialProfile;
  restLengthM: number;
  currentLengthM: number;
  relativeVelocityMps: number;
  horizontalCosine: number;
  transverseShockN?: number;
}

export interface BarLoadEvaluation {
  axialForceN: number;
  effectiveCapacityN: number;
  stressRatio: number;
  lateralBowM: number;
  failed: boolean;
  failureMode: FailureMode | null;
}

/**
 * Evaluates axial spring-damper load, Euler slenderness buckling penalty,
 * and transverse bending stress for a 2D structural truss member.
 */
export function evaluateBarLoad(input: BarSampleInput): BarLoadEvaluation {
  const {
    material,
    restLengthM,
    currentLengthM,
    relativeVelocityMps,
    horizontalCosine,
    transverseShockN = 0,
  } = input;

  const deltaM = currentLengthM - restLengthM;

  if (material.tensionOnly && deltaM <= 0) {
    return {
      axialForceN: 0,
      effectiveCapacityN: material.maxForceN,
      stressRatio: 0,
      lateralBowM: 0,
      failed: false,
      failureMode: null,
    };
  }

  const dampClamp = material.maxForceN * 0.55;
  const rawDamping = material.damping * relativeVelocityMps;
  const dampingForce = Math.max(-dampClamp, Math.min(dampClamp, rawDamping));
  const axialForceN = material.stiffness * deltaM + dampingForce;

  let bucklingMultiplier = 1.0;
  if (
    !material.tensionOnly &&
    axialForceN < 0 &&
    restLengthM > material.referenceBuckleLengthM
  ) {
    const slenderness = restLengthM / Math.max(0.1, material.referenceBuckleLengthM);
    bucklingMultiplier = Math.max(0.35, 1 / (slenderness * slenderness * 0.9));
  }

  const effectiveCapacityN =
    axialForceN < 0 ? material.maxForceN * bucklingMultiplier : material.maxForceN;

  const horiz = Math.min(1, Math.abs(horizontalCosine));
  const selfWeightPenaltyN = material.tensionOnly
    ? 0
    : horiz * Math.max(0, restLengthM - 2.0) * 580;

  const bendingLoadN =
    transverseShockN * (0.6 + 0.2 * restLengthM) + selfWeightPenaltyN;

  const stressRatio =
    (Math.abs(axialForceN) + bendingLoadN) / Math.max(1, effectiveCapacityN);

  let lateralBowM = 0;
  if (!material.tensionOnly) {
    const compRatio =
      axialForceN < 0 ? Math.min(1.15, Math.abs(axialForceN) / effectiveCapacityN) : 0;
    const buckleBow =
      compRatio > 0.2 ? ((compRatio - 0.2) / 0.8) * restLengthM * 0.06 : 0;
    const gravitySag = horiz * (restLengthM / 4.0) * 0.022;
    lateralBowM = buckleBow + gravitySag;
  }

  const failed = stressRatio >= 1.0;
  let failureMode: FailureMode | null = null;

  if (failed) {
    if (transverseShockN > material.maxForceN * 0.35) {
      failureMode = 'IMPACT_SHEAR';
    } else if (axialForceN < 0 && bucklingMultiplier < 0.85) {
      failureMode = 'EULER_BUCKLING';
    } else if (bendingLoadN > Math.abs(axialForceN)) {
      failureMode = 'BENDING_MOMENT';
    } else {
      failureMode = 'TENSION_SNAP';
    }
  }

  return {
    axialForceN,
    effectiveCapacityN,
    stressRatio,
    lateralBowM,
    failed,
    failureMode,
  };
}

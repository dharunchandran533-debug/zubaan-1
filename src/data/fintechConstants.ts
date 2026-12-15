import { ImpactAssumptions, SchemeConstants } from '../types';

export const DEFAULT_SCHEME_CONSTANTS: SchemeConstants = {
  checkedLabel: 'as checked Dec 2026, confirm with your bank',
  enrolmentCycle: 'June to May',
  pmsby: {
    name: 'PMSBY (Pradhan Mantri Suraksha Bima Yojana)',
    annualPremium: 20,
    minAge: 18,
    maxAge: 70,
    description: 'Accidental death and disability cover (information only)',
  },
  pmjjby: {
    name: 'PMJJBY (Pradhan Mantri Jeevan Jyoti Bima Yojana)',
    annualPremium: 436,
    minAge: 18,
    maxAge: 50,
    description: 'Annual renewable life cover (information only)',
  },
};

export const DEFAULT_IMPACT_ASSUMPTIONS: ImpactAssumptions = {
  telephonyRsPerMinute: 1,
  aiCostRsPerCall: 0.5,
  aiCallsPerAgreement: 4,
  minutesPerAgreement: 2,
  agreementsPerWorkerPerMonth: 1,
  checkInMinutesPerWorkerPerMonth: 4,
  contractorPricePerWorkerPerMonth: 30,
};

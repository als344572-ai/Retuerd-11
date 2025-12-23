import { GCCRules } from './types';

export const GCC_RULES: GCCRules = {
  bahrain: { 
    name: 'البحرين', flag: '🇧🇭', currency: 'د.ب',
    civilian: { rate: 0.02, max: 0.8, min: 200 },
    military: { rate: 0.025, max: 1.0, min: 300 } 
  },
  saudi: { 
    name: 'السعودية', flag: '🇸🇦', currency: 'ر.س',
    civilian: { rate: 0.0225, max: 1.0, min: 3000 },
    military: { rate: 0.028, max: 1.0, min: 3500 } 
  },
  uae: { 
    name: 'الإمارات', flag: '🇦🇪', currency: 'د.إ',
    civilian: { rate: 0.025, max: 0.8, min: 10000 },
    military: { rate: 0.033, max: 1.0, min: 12000 } 
  },
  kuwait: { 
    name: 'الكويت', flag: '🇰🇼', currency: 'د.ك',
    civilian: { rate: 0.02, max: 0.95, min: 1000 },
    military: { rate: 0.025, max: 1.0, min: 1200 } 
  },
  qatar: { 
    name: 'قطر', flag: '🇶🇦', currency: 'ر.ق',
    civilian: { rate: 0.05, max: 1.0, min: 15000 },
    military: { rate: 0.05, max: 1.0, min: 18000 } 
  },
  oman: { 
    name: 'عُمان', flag: '🇴🇲', currency: 'ر.ع',
    civilian: { rate: 0.02, max: 0.8, min: 225 },
    military: { rate: 0.025, max: 0.8, min: 300 } 
  }
};
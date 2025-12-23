export type CountryKey = 'bahrain' | 'saudi' | 'uae' | 'kuwait' | 'qatar' | 'oman';
export type ServiceType = 'civilian' | 'military';
export type AppMode = 'pension' | 'finance';
export type ScreenState = 'splash' | 'country' | 'main';

export interface RuleDetail {
  rate: number;
  max: number;
  min: number;
}

export interface CountryRule {
  name: string;
  flag: string;
  currency: string;
  civilian: RuleDetail;
  military: RuleDetail;
}

export interface GCCRules {
  [key: string]: CountryRule;
}

export interface TasheelInfo {
  maxAmount: string;
  tenure: string;
  t1: string;
  t2: string;
  t3: string;
}

export interface DsrInfo {
  dsr: string;
  isEligible: boolean;
  availableEmi: string;
  ccImpact: string;
}

export interface CalculationResults {
  pension: number;
  ratio: number;
  gap: number;
  securityScore: number;
  tasheel: TasheelInfo | null;
  dsr: DsrInfo | null;
}

export interface ChatMessage {
  role: 'user' | 'ai' | 'system';
  text: string;
  grounding?: any;
  id?: string;
  timestamp?: number;
  status?: 'sent' | 'delivered' | 'read';
}
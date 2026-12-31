import { IS_PRODUCTION } from '../../universal/config/env.ts';

// Is mutated by the Appconfiguration. Locally this object will be used as is.
export const featureToggle = {
  'AFIS.EMandates': true,
  'AFIS.blockDataForMultipleKvKVestigingen': true,
  'AMSAPP.universalAuth': !IS_PRODUCTION,
  'AMSAPP.universalAuth.servicesAllAccess': !IS_PRODUCTION,
  'AMSAPP.notificationService': true,
  'BRP.aantalBewonersOpAdresTonen': true,
  'BRP.verblijfplaatshistorie': true,
  'ENABLEU.enableApiRoutesOverAGW': !IS_PRODUCTION,
  'USER_FEEDBACK.fetchSurvey': true,
  cobrowse: false,
  'MA_ADMIN.router': !IS_PRODUCTION,
  'WONEN.vve': !IS_PRODUCTION,
  'WONEN.vve.monumentstatus': !IS_PRODUCTION,
  'WONEN.vve.zaken': !IS_PRODUCTION,
  'VERGUNNINGEN.VTHOnPowerbrowserActive': !IS_PRODUCTION,
  'KLANT_CONTACT.afspraken': !IS_PRODUCTION,
  'KLANT_CONTACT.communicatievoorkeuren': !IS_PRODUCTION,
  'KLANT_CONTACT.thema': !IS_PRODUCTION,
  'MELDINGEN.newTipsDesign': !IS_PRODUCTION,
  'MELDINGEN.newTipsDesign.markAsRead': false,
  'HLI.stadspas.securityCode': true,
  'HLI.stadspas.pcBudgetNormalization': !IS_PRODUCTION,
  'JZD.llvInBehandeling': !IS_PRODUCTION,
  'WMO.fetchWmo.addMaVoorzieningenApiProps': true,
  'JZD.voorziening.stopzetten': !IS_PRODUCTION,
  'JZD.voorziening.allowIncompleteConfigData': false,
  'ERFPACHT.service': !IS_PRODUCTION,
  'ERFPACHT.wijzigingsaanvragen': !IS_PRODUCTION,
  'USER_FEEDBACK.service.jira': !IS_PRODUCTION,
  'USER_FEEDBACK.router.protected': !IS_PRODUCTION,
  'USER_FEEDBACK.router.admin': !IS_PRODUCTION,
  'INKOMEN.bijzondereBijstand': !IS_PRODUCTION,
  'SERVICE_ALERTS.router.admin': !IS_PRODUCTION,
};
// globalThis is used to make sure featureToggles imported from frontend *-thema-configs have access.
globalThis.MA_FEATURETOGGLES = featureToggle;
export type FeatureToggles = typeof featureToggle;
export type FeatureToggleKey = keyof FeatureToggles;

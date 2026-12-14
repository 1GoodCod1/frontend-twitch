import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const files = [
  'frontend-twitch/src/i18n/locales/en.ts',
  'frontend-twitch/src/i18n/locales/ru.ts',
  'frontend-twitch/src/index.css',
  'frontend-twitch/src/pages/UserWinHistoryPage.tsx',
  'frontend-twitch/src/pages/ViewerDashboardPage.tsx',
  'frontend-twitch/src/components/viewer/ViewerStatsTab.tsx',
  'frontend-twitch/src/App.tsx',
  'frontend-twitch/src/components/ticket/TicketDrawModal.tsx',
  'frontend-twitch/vite.config.ts',
  'frontend-twitch/src/pages/FairnessIndexPage.tsx',
  'frontend-twitch/src/pages/FairnessPage.tsx',
  'frontend-twitch/index.html',
  'frontend-twitch/src/pages/TermsPage.tsx',
  'frontend-twitch/src/pages/PrivacyPolicyPage.tsx',
  'frontend-twitch/src/components/fairness/FairnessCertificateView.tsx',
  'frontend-twitch/src/components/public-giveaway/DrawSetupStage.tsx',
  'frontend-twitch/src/components/public-giveaway/ControlPanel.tsx',
  'api-twitch/src/bot-chat/bot-auth.controller.ts',
  'api-twitch/src/extension/extension-oauth.controller.ts',
  'kick/web/src/i18n/ru.ts',
  'kick/web/src/i18n/en.ts',
  'kick/web/src/appearance/ThemeCustomizer.tsx',
  'kick/web/index.html',
];

for (const rel of files) {
  const f = new URL(rel, root);
  let s = fs.readFileSync(f, 'utf8');
  const before = s;
  s = s.replaceAll('privacy@strogo.tv', 'privacy@1mpstudio.xyz');
  s = s.replaceAll('support@strogo.tv', 'support@1mpstudio.xyz');
  s = s.replaceAll('strogo.tv', '1mpstudio.xyz');
  s = s.replaceAll('@strogo', '@1mpresion');
  s = s.replaceAll('STROGO TV', '1MP Studio');
  s = s.replaceAll('STROGO', '1MP Studio');
  s = s.replaceAll('placeholder="strogo"', 'placeholder="1mpresion"');
  s = s.replaceAll('strogo-fairness.tsr', '1mpstudio-fairness.tsr');
  if (s !== before) fs.writeFileSync(f, s);
  else console.log('unchanged', rel);
}
console.log('done');

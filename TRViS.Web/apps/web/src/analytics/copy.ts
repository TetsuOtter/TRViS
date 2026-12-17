export function analyticsCopy(english: boolean) {
  return english ? {
    permission: 'Allow usage data collection (optional)',
    change: 'You can change this at any time on this screen.',
    details: 'Uses Google Analytics. Turning this off asks for confirmation and reloads the page to stop collection.',
    stopConfirm: 'Stop usage data collection and reload the page?',
    withdraw: 'Withdraw privacy policy consent',
    withdrawConfirm: 'Withdraw privacy policy consent and reload the page? You will need to agree again to use the app.',
  } : {
    permission: '利用状況の収集を許可する（任意）',
    change: 'この画面でいつでも変更できます。',
    details: 'Google Analyticsを使用します。OFFにすると確認後にページを再読み込みし、収集を停止します。',
    stopConfirm: '利用状況の収集を停止して、ページを再読み込みしますか？',
    withdraw: 'プライバシーポリシーへの同意を取り消す',
    withdrawConfirm: 'プライバシーポリシーへの同意を取り消して、ページを再読み込みしますか？ アプリの利用には再度同意が必要です。',
  };
}

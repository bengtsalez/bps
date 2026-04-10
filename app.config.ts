// Applikationskonfiguration för BPS Projekthantering
// Dessa värden är statiska och bundlas i applikationen
export default defineAppConfig({
  // Appnamn
  appName: 'BPS Projekthantering',
  appVersion: '0.1.0',

  // UI-konfiguration
  ui: {
    primary: 'blue',
    gray: 'slate'
  },

  // MVP-begränsningar (ingen bokföring)
  features: {
    accounting: false,      // Bokföring är INTE tillåtet
    chartOfAccounts: false, // Ingen kontoplan
    vatReports: false,      // Ingen momsrapport
    generalLedger: false    // Inget huvudbokssystem
  }
})

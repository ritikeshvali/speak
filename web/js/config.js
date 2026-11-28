/* Deployment settings. Edit these, nothing else, when the API or Firebase project changes. */
export default {
  // Scoring API base URL, no trailing slash. Local: "http://localhost:8000"
  apiBase: "https://speak-api.ambitioushill-113c4ed3.centralindia.azurecontainerapps.io",
  // Firebase web config (Project settings, then Your apps). Not secret: it identifies the project;
  // Firestore security rules decide who can read what. null = accounts off.
  firebase: {
    apiKey: "AIzaSyBAe5eBvw3n32RaGOxCRLLortIBmoaaGyc",
    authDomain: "speak.ritikeshvali.com",   // our own domain: helper files are copied in at deploy (pages.yml)
    projectId: "speak-938c9",
    appId: "1:662490348262:web:181eb1e3aeef71fd845927",
  },
};

// GatherDraw configuration. Never place Stripe secret keys in this file.
// Leave API_BASE_URL blank until the Cloudflare Worker has been deployed and tested.
window.GatherDrawSettings=Object.freeze({
  API_BASE_URL: '',
  BETA_MODE: true,
  // Optional cookie-free aggregate counts; leave blank until the Worker is deployed.
  ANALYTICS_API_BASE_URL: '',
  ANALYTICS_SOURCE: 'website'
});
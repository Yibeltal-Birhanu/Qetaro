// Temporary rollout for the two TeraHub deployments. A gateway key always
// disables simulation, even if the deployment is still configured for demos.
export function demoPayments() {
  if (process.env.CHAPA_SECRET_KEY) return false;
  if (process.env.QETARO_PAYMENT_MODE !== undefined) {
    return process.env.QETARO_PAYMENT_MODE === "demo";
  }
  return process.env.NODE_ENV === "development" ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL === "qetaro.vercel.app" ||
    process.env.VERCEL_PROJECT_ID === "prj_OcrWWe1soDMwBddVZKRmsTKv0veo" ||
    process.env.RENDER_SERVICE_ID === "srv-dcl8rck0916s73d89lv0";
}

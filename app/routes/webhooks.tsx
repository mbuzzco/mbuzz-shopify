import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, session, admin, payload } = await authenticate.webhook(request);

  // Webhooks are configured to be sent directly to mbuzz.co/webhooks/shopify
  // This route is just a fallback if needed for local development
  console.log(`Received ${topic} webhook for ${shop}`);

  switch (topic) {
    case "ORDERS_PAID":
      // Forward to mbuzz if not already configured in shopify.app.toml
      console.log("Order paid webhook received:", payload);
      break;
    case "CUSTOMERS_CREATE":
      console.log("Customer created webhook received:", payload);
      break;
    case "APP_UNINSTALLED":
      // Clean up shop data when app is uninstalled
      if (session) {
        // await prisma.session.deleteMany({ where: { shop } });
        // await prisma.shopSettings.delete({ where: { shop } });
      }
      break;
    default:
      console.log(`Unhandled webhook topic: ${topic}`);
  }

  return new Response();
};

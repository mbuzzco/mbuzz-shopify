/**
 * mbuzz Web Pixel Extension
 *
 * Runs in Shopify's sandboxed checkout context to capture
 * customer email for identity linking during checkout.
 */

const API_URL = "https://api.mbuzz.co/api/v1";
const VISITOR_COOKIE = "_mbuzz_vid";

register(({ analytics, browser, settings }) => {
  const apiKey = settings.api_key;

  if (!apiKey) {
    console.warn("[mbuzz] No API key configured for pixel");
    return;
  }

  /**
   * Get visitor ID from cookie
   */
  async function getVisitorId() {
    try {
      const cookie = await browser.cookie.get(VISITOR_COOKIE);
      return cookie?.value || null;
    } catch (e) {
      return null;
    }
  }

  /**
   * Send identify call to mbuzz API
   */
  async function identify(email, traits = {}) {
    const visitorId = await getVisitorId();

    if (!visitorId) {
      console.warn("[mbuzz] No visitor ID found, cannot identify");
      return;
    }

    const identifyData = {
      user_id: email,
      visitor_id: visitorId,
      traits: {
        email,
        ...traits
      }
    };

    try {
      const response = await fetch(`${API_URL}/identify`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(identifyData)
      });

      if (response.ok) {
        console.log("[mbuzz] Checkout identify successful:", email);
      }
    } catch (e) {
      console.warn("[mbuzz] Checkout identify error:", e.message);
    }
  }

  // Subscribe to checkout contact info submission
  analytics.subscribe("checkout_contact_info_submitted", async (event) => {
    const checkout = event.data?.checkout;
    const email = checkout?.email;

    if (email) {
      await identify(email, {
        first_name: checkout?.billingAddress?.firstName,
        last_name: checkout?.billingAddress?.lastName,
        phone: checkout?.phone,
        source: "shopify_checkout"
      });
    }
  });

  // Backup: checkout completion
  analytics.subscribe("checkout_completed", async (event) => {
    const checkout = event.data?.checkout;
    const email = checkout?.email;

    if (email) {
      await identify(email, {
        first_name: checkout?.billingAddress?.firstName,
        last_name: checkout?.billingAddress?.lastName,
        phone: checkout?.phone,
        source: "shopify_checkout_completed"
      });
    }
  });

  console.log("[mbuzz] Checkout pixel initialized");
});

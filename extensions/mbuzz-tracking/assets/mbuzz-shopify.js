(function() {
  'use strict';

  // NOTE: Session cookie removed in 0.7.0 - server handles session resolution
  // Configuration
  const VISITOR_COOKIE = '_mbuzz_vid';
  const VISITOR_STORAGE_KEY = '_mbuzz_vid'; // localStorage key for checkout pixel access
  const VISITOR_EXPIRY = 63072000; // 2 years in seconds
  const CART_ATTR_VISITOR = '_mbuzz_visitor_id';

  // Get config from window (set by Liquid block)
  const config = window.mbuzzConfig || {};
  const apiKey = config.apiKey;
  const apiUrl = config.apiUrl || 'https://api.mbuzz.co/api/v1';
  const debug = config.debug || false;

  // Logging
  function log(...args) {
    if (debug) console.log('[mbuzz]', ...args);
  }

  function warn(...args) {
    if (debug) console.warn('[mbuzz]', ...args);
  }

  // Cookie utilities
  function getCookie(name) {
    const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    return match ? match[2] : null;
  }

  function setCookie(name, value, maxAge) {
    document.cookie = `${name}=${value};path=/;max-age=${maxAge};SameSite=Lax`;
  }

  // ID generation (64-char hex, matches server-side SDKs)
  function generateId() {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
  }

  // Visitor ID management
  function getVisitorId() {
    let vid = getCookie(VISITOR_COOKIE);
    if (!vid) {
      // Try localStorage as fallback (may have been set in previous session)
      vid = localStorage.getItem(VISITOR_STORAGE_KEY);
    }
    if (!vid) {
      vid = generateId();
      log('Created new visitor:', vid);
    }
    // Always ensure both cookie and localStorage are set
    setCookie(VISITOR_COOKIE, vid, VISITOR_EXPIRY);
    try {
      localStorage.setItem(VISITOR_STORAGE_KEY, vid);
    } catch (e) {
      // localStorage may be disabled
    }
    return vid;
  }

  // Extract UTM parameters from URL
  function getUtmParams() {
    const params = new URLSearchParams(window.location.search);
    const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
    const utm = {};
    utmKeys.forEach(key => {
      const value = params.get(key);
      if (value) utm[key] = value;
    });
    return Object.keys(utm).length > 0 ? utm : null;
  }

  // Store visitor ID in Shopify cart attributes (for webhook attribution)
  async function storeInCart() {
    const visitorId = getVisitorId();

    try {
      const response = await fetch('/cart/update.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attributes: {
            [CART_ATTR_VISITOR]: visitorId
          }
        })
      });

      if (response.ok) {
        log('Stored visitor ID in cart attributes');
      } else {
        warn('Failed to store cart attributes:', response.status);
      }
    } catch (e) {
      warn('Error storing cart attributes:', e.message);
    }
  }

  // Track initial session to mbuzz API (on first page view with UTMs)
  // NOTE: Server handles session resolution via user_agent fingerprinting
  async function trackSession() {
    if (!apiKey) {
      warn('No API key configured');
      return;
    }

    const visitorId = getVisitorId();
    const utm = getUtmParams();

    // Only track session on landing pages with UTM params (acquisition context)
    if (!utm && !document.referrer) {
      log('No UTM params or referrer, skipping session track');
      return;
    }

    const sessionData = {
      visitor_id: visitorId,
      url: window.location.href,
      referrer: document.referrer || null,
      user_agent: navigator.userAgent
    };

    // Add UTM params if present
    if (utm) {
      sessionData.utm = utm;
    }

    try {
      const response = await fetch(`${apiUrl}/sessions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ session: sessionData })
      });

      if (response.ok) {
        log('Session tracked');
      } else {
        warn('Session tracking failed:', response.status);
      }
    } catch (e) {
      warn('Session tracking error:', e.message);
    }
  }

  // Track event to mbuzz API
  // NOTE: No session_id - server resolves session via user_agent fingerprinting
  async function trackEvent(eventType, properties = {}) {
    if (!apiKey) {
      warn('No API key configured');
      return false;
    }

    const visitorId = getVisitorId();

    const eventData = {
      events: [{
        event_type: eventType,
        visitor_id: visitorId,
        user_agent: navigator.userAgent,
        timestamp: new Date().toISOString(),
        properties: {
          url: window.location.href,
          ...properties
        }
      }]
    };

    try {
      const response = await fetch(`${apiUrl}/events`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(eventData)
      });

      if (response.ok) {
        log('Event tracked:', eventType, properties);
        return true;
      } else {
        warn('Event tracking failed:', response.status);
        return false;
      }
    } catch (e) {
      warn('Event tracking error:', e.message);
      return false;
    }
  }

  // Track conversion to mbuzz API
  // NOTE: No session_id - server resolves session via user_agent fingerprinting
  async function trackConversion(conversionType, properties = {}) {
    if (!apiKey) {
      warn('No API key configured');
      return false;
    }

    const visitorId = getVisitorId();

    const conversionData = {
      conversion: {
        conversion_type: conversionType,
        visitor_id: visitorId,
        user_agent: navigator.userAgent,
        ...properties
      }
    };

    try {
      const response = await fetch(`${apiUrl}/conversions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(conversionData)
      });

      if (response.ok) {
        log('Conversion tracked:', conversionType, properties);
        return true;
      } else {
        warn('Conversion tracking failed:', response.status);
        return false;
      }
    } catch (e) {
      warn('Conversion tracking error:', e.message);
      return false;
    }
  }

  // Identify user
  async function identify(userId, traits = {}) {
    if (!apiKey) {
      warn('No API key configured');
      return false;
    }

    const visitorId = getVisitorId();

    const identifyData = {
      user_id: userId,
      visitor_id: visitorId,
      traits: traits
    };

    try {
      const response = await fetch(`${apiUrl}/identify`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(identifyData)
      });

      if (response.ok) {
        log('User identified:', userId);
        return true;
      } else {
        warn('Identify failed:', response.status);
        return false;
      }
    } catch (e) {
      warn('Identify error:', e.message);
      return false;
    }
  }

  // Auto-track add to cart
  function setupAddToCartTracking() {
    if (config.autoAddToCart === false) return;

    // Listen for Shopify's cart AJAX events
    const originalFetch = window.fetch;
    window.fetch = async function(...args) {
      const response = await originalFetch.apply(this, args);

      const url = args[0];
      if (typeof url === 'string' && url.includes('/cart/add')) {
        // Clone response to read body without consuming it
        const clonedResponse = response.clone();
        try {
          const data = await clonedResponse.json();
          trackEvent('add_to_cart', {
            product_id: data.product_id,
            variant_id: data.variant_id,
            product_title: data.product_title,
            price: data.price / 100, // Shopify returns price in cents
            quantity: data.quantity
          });
          // Update cart attributes after add
          storeInCart();
        } catch (e) {
          // Ignore JSON parse errors
        }
      }

      return response;
    };

    log('Add to cart tracking enabled');
  }

  // Auto-identify logged in customers
  function autoIdentifyCustomer() {
    if (config.autoIdentify === false) return;

    // Check if Shopify customer object is available (set by Liquid)
    const customer = window.mbuzzCustomer;
    if (customer && customer.id) {
      identify(customer.id.toString(), {
        email: customer.email,
        first_name: customer.first_name,
        last_name: customer.last_name
      });
    }
  }

  // Initialize
  function init() {
    log('Initializing mbuzz tracking (v0.7.0 - server-side sessions)');

    // Store visitor ID in cart (for webhook attribution)
    storeInCart();

    // Track session on landing pages with acquisition context
    trackSession();

    // Setup auto-tracking
    setupAddToCartTracking();

    // Auto-identify logged in customers
    autoIdentifyCustomer();

    // Track page view if enabled
    if (config.autoPageView !== false) {
      trackEvent('page_view', {
        title: document.title,
        path: window.location.pathname
      });
    }

    log('mbuzz tracking initialized');
  }

  // Expose public API
  // NOTE: getSessionId removed in v0.7.0 - server handles sessions
  window.mbuzz = {
    event: trackEvent,
    conversion: trackConversion,
    identify: identify,
    getVisitorId: getVisitorId
  };

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

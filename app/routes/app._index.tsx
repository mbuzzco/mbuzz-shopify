import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { useActionData, useLoaderData, useSubmit } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  TextField,
  Button,
  Banner,
  Text,
  BlockStack,
  InlineStack,
  Link,
  Box,
} from "@shopify/polaris";
import { useState, useCallback } from "react";
import { authenticate, prisma } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  // Get current settings
  const settings = await prisma.shopSettings.findUnique({
    where: { shop },
  });

  return json({
    shop,
    apiKey: settings?.apiKey || "",
    hasApiKey: !!settings?.apiKey,
  });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const formData = await request.formData();
  const apiKey = formData.get("apiKey") as string;

  // Validate API key format
  if (apiKey && !apiKey.startsWith("sk_")) {
    return json({ success: false, error: "Invalid API key format. Keys should start with sk_" });
  }

  // Save settings
  await prisma.shopSettings.upsert({
    where: { shop },
    update: { apiKey },
    create: { shop, apiKey },
  });

  return json({ success: true, message: "Settings saved successfully!" });
};

export default function Index() {
  const { shop, apiKey: savedApiKey, hasApiKey } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const submit = useSubmit();

  const [apiKey, setApiKey] = useState(savedApiKey);

  const handleSubmit = useCallback(() => {
    submit({ apiKey }, { method: "post" });
  }, [apiKey, submit]);

  return (
    <Page title="mbuzz Attribution">
      <Layout>
        {actionData?.success && (
          <Layout.Section>
            <Banner tone="success" onDismiss={() => {}}>
              {actionData.message}
            </Banner>
          </Layout.Section>
        )}

        {actionData?.error && (
          <Layout.Section>
            <Banner tone="critical" onDismiss={() => {}}>
              {actionData.error}
            </Banner>
          </Layout.Section>
        )}

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">
                Configuration
              </Text>

              <Text as="p" variant="bodyMd" tone="subdued">
                Connect your mbuzz account to enable multi-touch attribution tracking.
              </Text>

              <TextField
                label="mbuzz API Key"
                value={apiKey}
                onChange={setApiKey}
                autoComplete="off"
                placeholder="sk_live_..."
                helpText={
                  <span>
                    Get your API key from{" "}
                    <Link url="https://mbuzz.co/dashboard/api-keys" target="_blank">
                      mbuzz.co/dashboard/api-keys
                    </Link>
                  </span>
                }
              />

              <InlineStack align="end">
                <Button variant="primary" onClick={handleSubmit}>
                  Save Settings
                </Button>
              </InlineStack>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">
                Setup Instructions
              </Text>

              <BlockStack gap="200">
                <Text as="p" variant="bodyMd">
                  <strong>Step 1:</strong> Enter your mbuzz API key above and save.
                </Text>

                <Text as="p" variant="bodyMd">
                  <strong>Step 2:</strong> Enable the theme extension:
                </Text>

                <Box paddingInlineStart="400">
                  <BlockStack gap="100">
                    <Text as="p" variant="bodyMd">
                      • Go to <strong>Online Store</strong> → <strong>Themes</strong> → <strong>Customize</strong>
                    </Text>
                    <Text as="p" variant="bodyMd">
                      • Click <strong>App embeds</strong> in the left sidebar
                    </Text>
                    <Text as="p" variant="bodyMd">
                      • Enable <strong>mbuzz Attribution</strong>
                    </Text>
                    <Text as="p" variant="bodyMd">
                      • Enter your API key in the extension settings
                    </Text>
                    <Text as="p" variant="bodyMd">
                      • Click <strong>Save</strong>
                    </Text>
                  </BlockStack>
                </Box>

                <Text as="p" variant="bodyMd">
                  <strong>Step 3:</strong> Configure webhook secret in mbuzz:
                </Text>

                <Box paddingInlineStart="400">
                  <BlockStack gap="100">
                    <Text as="p" variant="bodyMd">
                      • Go to{" "}
                      <Link url="https://mbuzz.co/dashboard/settings" target="_blank">
                        mbuzz.co/dashboard/settings
                      </Link>
                    </Text>
                    <Text as="p" variant="bodyMd">
                      • Enter your Shopify domain: <strong>{shop}</strong>
                    </Text>
                    <Text as="p" variant="bodyMd">
                      • Enter your webhook signing secret from Shopify Admin
                    </Text>
                  </BlockStack>
                </Box>
              </BlockStack>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">
                What Gets Tracked
              </Text>

              <BlockStack gap="200">
                <Text as="p" variant="bodyMd">
                  <strong>Automatic tracking:</strong>
                </Text>
                <Box paddingInlineStart="400">
                  <BlockStack gap="100">
                    <Text as="p" variant="bodyMd">• Page views with UTM parameters</Text>
                    <Text as="p" variant="bodyMd">• Session start with referrer data</Text>
                    <Text as="p" variant="bodyMd">• Add to cart events</Text>
                    <Text as="p" variant="bodyMd">• Customer identification (logged in users)</Text>
                  </BlockStack>
                </Box>

                <Text as="p" variant="bodyMd">
                  <strong>Webhook events:</strong>
                </Text>
                <Box paddingInlineStart="400">
                  <BlockStack gap="100">
                    <Text as="p" variant="bodyMd">• Order completed → Purchase conversion with attribution</Text>
                    <Text as="p" variant="bodyMd">• Customer created → Identity linking</Text>
                  </BlockStack>
                </Box>
              </BlockStack>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">
                Need Help?
              </Text>

              <Text as="p" variant="bodyMd">
                Visit our{" "}
                <Link url="https://mbuzz.co/docs/platforms-shopify" target="_blank">
                  Shopify integration documentation
                </Link>{" "}
                for detailed setup instructions and troubleshooting.
              </Text>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

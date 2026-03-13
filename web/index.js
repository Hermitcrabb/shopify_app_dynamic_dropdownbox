// @ts-check
import { join } from "path";
import { readFileSync } from "fs";
import express from "express";
import serveStatic from "serve-static";

import shopify from "./shopify.js";
import productCreator from "./product-creator.js";
import PrivacyWebhookHandlers from "./privacy.js";

const PORT = parseInt(
  process.env.BACKEND_PORT || process.env.PORT || "3000",
  10,
);

const STATIC_PATH =
  process.env.NODE_ENV === "production"
    ? `${process.cwd()}/frontend/dist`
    : `${process.cwd()}/frontend/`;

const app = express();

// Set up Shopify authentication and webhook handling
app.get(shopify.config.auth.path, shopify.auth.begin());
app.get(
  shopify.config.auth.callbackPath,
  shopify.auth.callback(),
  shopify.redirectToShopifyOrAppRoot(),
);
app.post(
  shopify.config.webhooks.path,
  shopify.processWebhooks({ webhookHandlers: PrivacyWebhookHandlers }),
);

// If you are adding routes outside of the /api path, remember to
// also add a proxy rule for them in web/frontend/vite.config.js

app.use("/api/*", shopify.validateAuthenticatedSession());

app.use(express.json());

app.get("/api/products/count", async (_req, res) => {
  const client = new shopify.api.clients.Graphql({
    session: res.locals.shopify.session,
  });

  const countData = await client.request(`
    query shopifyProductCount {
      productsCount {
        count
      }
    }
  `);

  res.status(200).send({ count: countData.data.productsCount.count });
});

app.post("/api/products", async (_req, res) => {
  let status = 200;
  let error = null;

  try {
    await productCreator(res.locals.shopify.session);
  } catch (e) {
    console.log(`Failed to process products/create: ${e.message}`);
    status = 500;
    error = e.message;
  }
  res.status(status).send({ success: status === 200, error });
});

//   Save options or dropdown
app.post("/api/save-options", async (req, res) => {
  try {
    const { locationOption, optionText, optionsText } = req.body;
    const finalText = locationOption || optionText || optionsText;

    if (!finalText) {
      return res
        .status(400)
        .json({ success: false, error: "Value is required" });
    }

    console.log("Saving location option:", finalText);

    const client = new shopify.api.clients.Rest({
      session: res.locals.shopify.session,
    });

    // Save the options as a metafield
    await client.post({
      path: "metafields",
      data: {
        metafield: {
          namespace: "store_dropdown",
          key: "store_options",
          value: finalText,
          type: "multi_line_text_field", // Changed to multi_line for new lines (\n)
          owner_resource: "app", // make it an app metafield
          access: {
            read: "public_read", // allow storefront access
          },
        },
      },
    });

    res.status(200).json({ success: true });
  } catch (error) {
    console.error("Metafield Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get existing options
app.get("/api/get-options", async (req, res) => {
  try {
    const client = new shopify.api.clients.Rest({
      session: res.locals.shopify.session,
    });

    const response = await client.get({ path: "metafields" });

    const metafield = response.body.metafields.find(
      (m) => m.namespace === "store_dropdown" && m.key === "store_options",
    );

    res.status(200).json({ value: metafield ? metafield.value : "" });
  } catch (error) {
    console.error("Failed to fetch metafield:", error);
    res.status(500).json({ error: error.message });
  }
});

app.use(shopify.cspHeaders());
app.use(serveStatic(STATIC_PATH, { index: false }));

app.use("/*", shopify.ensureInstalledOnShop(), async (_req, res, _next) => {
  return res
    .status(200)
    .set("Content-Type", "text/html")
    .send(
      readFileSync(join(STATIC_PATH, "index.html"))
        .toString()
        .replace("%VITE_SHOPIFY_API_KEY%", process.env.SHOPIFY_API_KEY || ""),
    );
});

app.listen(PORT);

import { useState, useCallback, useEffect } from "react";
import {
  Page,
  TextField,
  Button,
  VerticalStack,
  Text,
  HorizontalStack,
  AlphaCard,
} from "@shopify/polaris";

export function SaveDropDown() {
  const [optionsText, setOptionsText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // 1. Fetch current options from the server on mount
  useEffect(() => {
    async function fetchOptions() {
      try {
        const response = await fetch("/api/get-options");
        if (response.ok) {
          const data = await response.json();
          // If metafield exists, set it; otherwise keep it empty or default
          if (data.value) {
            setOptionsText(data.value || "");
          }
        }
      } catch (err) {
        console.error("Failed to fetch existing options:", err);
      } finally {
        setIsFetching(false);
      }
    }
    fetchOptions();
  }, []);

  const handleSave = useCallback(async () => {
    if (!optionsText.trim()) return;
    setIsLoading(true);
    setSaveSuccess(false);

    try {
      const response = await fetch("/api/save-options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionsText }),
      });

      if (response.ok) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
        console.log("Options saved successfully!");
      }
    } catch (err) {
      console.error("Network error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [optionsText]);

  //Previewing the options on how it looks
  const previewOptions = optionsText
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => line.trim());

  return (
    <AlphaCard>
      <VerticalStack gap="400">
        <Text variant="headingMd" as="h2">
          Configure Store Dropdown Options
        </Text>

        <Text variant="bodyMd" as="p" tone="subdued">
          Enter each store name on a new line. These will appear as options in
          the checkout dropdown.
        </Text>

        <TextField
          label="Store Options"
          value={optionsText}
          onChange={(val) => setOptionsText(val)}
          helpText="Example: Hamro Pasal, Mero Pasal, Sab ko Pasal, Timro Pasal"
          multiline={5}
          autoComplete="off"
          disabled={isFetching}
          placeholder={
            isFetching
              ? "Loading options..."
              : "Hamro Pasal\nMero Pasal\nSab ko Pasal\nTimro Pasal"
          }
        />

        <HorizontalStack align="end">
          <Button
            loading={isLoading}
            primary
            onClick={handleSave}
            disabled={isFetching}
          >
            {isFetching ? "Loading..." : "Save Options"}
          </Button>
        </HorizontalStack>

        {saveSuccess && (
          <div style={{ color: "#2e7d32", marginTop: "0.5rem" }}>
            ✓ Options saved successfully!
          </div>
        )}

        {previewOptions.length > 0 && (
          <div style={{ marginTop: "1rem" }}>
            <Text variant="headingSm" as="h3">
              Preview in Checkout:
            </Text>
            <select
              style={{
                width: "100%",
                marginTop: "0.5rem",
                padding: "0.5rem",
                background: "#f6f6f7",
                border: "1px solid #ccc",
                borderRadius: "0.25rem",
              }}
              disabled
              value="" // Always show placeholder
            >
              <option value="" disabled>
                Select a Store
              </option>
              {previewOptions.map((option, index) => (
                <option key={index} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        )}
      </VerticalStack>
    </AlphaCard>
  );
}

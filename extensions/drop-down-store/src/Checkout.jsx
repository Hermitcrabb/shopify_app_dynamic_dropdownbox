import { render } from "preact";
import { useState, useMemo, useEffect, useRef } from "preact/hooks";
import {
  useAppMetafields,
  useApplyMetafieldsChange,
  useInstructions,
} from "@shopify/ui-extensions/checkout/preact";

export default function () {
  render(<Extension />, document.body);
}

function Extension() {
  const applyMetafieldsChange = useApplyMetafieldsChange();
  const appMetafields = useAppMetafields();
  const instructions = useInstructions();
  const isSaving = useRef(false);
  const userHasSelected = useRef(false);

  const optionsArray = useMemo(() => {
    const raw =
      appMetafields.find(
        (m) =>
          m.metafield.namespace === "store_dropdown" &&
          m.metafield.key === "store_options",
      )?.metafield.value || "";

    return raw
      .split("\n")
      .map((opt) => opt.trim())
      .filter((opt) => opt !== "");
  }, [appMetafields]);

  const savedValue = useMemo(() => {
    return (
      appMetafields.find(
        (m) =>
          m.metafield.namespace === "custom" &&
          m.metafield.key === "store_option",
      )?.metafield.value || ""
    );
  }, [appMetafields]);

  const [selectedValue, setSelectedValue] = useState(savedValue);

  useEffect(() => {
    if (!isSaving.current && !userHasSelected.current) {
      setSelectedValue(savedValue);
    }
  }, [savedValue]);

  const onSelectChange = async (event) => {
    // Block if checkout doesn't support cart metafields
    if (!instructions?.metafields?.canSetCartMetafields) {
      console.error("Cart metafields not supported in this checkout");
      return;
    }

    const valString = String(
      typeof event === "string"
        ? event
        : event?.detail?.value ?? event?.target?.value ?? event ?? "",
    );

    userHasSelected.current = true;
    setSelectedValue(valString);
    isSaving.current = true;

    try {
      const result = await applyMetafieldsChange({
        type: "updateCartMetafield",
        metafield: {
          namespace: "custom",
          key: "store_option",
          type: "single_line_text_field",
          value: valString,
        },
      });

      if (result.type === "error") {
        console.error("Failed to save metafield:", result.message);
      }
    } finally {
      isSaving.current = false;
    }
  };

  // Don't render if metafields not supported
  if (!instructions?.metafields?.canSetCartMetafields) {
    return null;
  }

  return (
    <s-stack gap="base">
      <s-text>Please select your Store preference:</s-text>

      <s-select
        label="Do you have a preferred store? If yes select one."
        value={selectedValue}
        onChange={onSelectChange}
      >
        <s-option value="" disabled={true}>
          Select an Store
        </s-option>

        {optionsArray.map((option) => (
          <s-option key={option} value={option}>
            {option}
          </s-option>
        ))}
      </s-select>
    </s-stack>
  );
}

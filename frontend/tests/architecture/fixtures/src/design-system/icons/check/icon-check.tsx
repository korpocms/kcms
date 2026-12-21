import type { ReactElement } from "react";
// Forbidden: icons use no React Aria.
import { Text } from "react-aria-components";

export function IconCheck(): ReactElement {
  return (
    <Text>
      <svg aria-hidden="true" />
    </Text>
  );
}

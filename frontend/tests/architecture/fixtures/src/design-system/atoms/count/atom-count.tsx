// Forbidden: the design system never imports the application's TanStack libraries.
import { useQuery } from "@tanstack/react-query";
import type { ReactElement } from "react";

export function AtomCount(props: { queryKey: string }): ReactElement {
  const count = useQuery({ queryKey: [props.queryKey] });
  return <span>{String(count.data)}</span>;
}

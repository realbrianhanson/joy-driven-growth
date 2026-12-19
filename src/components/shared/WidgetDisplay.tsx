import type { ComponentProps } from "react";
import { PUBLIC_APP_URL } from "@/lib/config";
import { WidgetRenderer, useWidgetTheme } from "./WidgetRenderer";

export function WidgetDisplay(props: ComponentProps<typeof WidgetRenderer>) {
  const theme = useWidgetTheme(props.theme);
  return (
    <div className="p-1">
      <WidgetRenderer {...props} />
      <p className="mt-3 text-center text-xs">
        <a href={PUBLIC_APP_URL || "/"} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center rounded-full px-3 py-1 hover:underline"
          style={{ color: theme.muted, backgroundColor: theme.surface }}>
          Collected with Happy Client
        </a>
      </p>
    </div>
  );
}

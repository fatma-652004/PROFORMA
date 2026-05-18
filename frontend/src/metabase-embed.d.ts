import type { DetailedHTMLProps, HTMLAttributes } from "react";

type MetabaseDashboardElementProps = DetailedHTMLProps<
  HTMLAttributes<HTMLElement> & {
    token?: string;
    "with-title"?: string | boolean;
    "with-downloads"?: string | boolean;
  },
  HTMLElement
>;

declare global {
  namespace React {
    namespace JSX {
      interface IntrinsicElements {
        "metabase-dashboard": MetabaseDashboardElementProps;
      }
    }
  }

  interface Window {
    defineMetabaseConfig?: (config: {
      theme?: { preset?: string };
      isGuest?: boolean;
      instanceUrl?: string;
    }) => void;
    metabaseConfig?: {
      theme?: { preset?: string };
      isGuest?: boolean;
      instanceUrl?: string;
    };
  }
}

export {};

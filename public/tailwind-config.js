tailwind.config = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        "surface-container": "#f2ede9", "inverse-on-surface": "#f5f0ec",
        "primary-fixed-dim": "#ffb77d", "outline": "#887364",
        "inverse-surface": "#32302e", "on-error-container": "#93000a",
        "surface-container-lowest": "#ffffff", "on-surface": "#1c1b19",
        "surface-container-low": "#f7f3ef", "primary-container": "#b15f00",
        "on-surface-variant": "#554336", "outline-variant": "#dbc2b0",
        "secondary-container": "#fd8a42", "on-background": "#1c1b19",
        "surface-bright": "#fdf8f5", "error-container": "#ffdad6",
        "secondary": "#9b4500", "surface-variant": "#e6e2de",
        "background": "#fdf8f5", "on-primary": "#ffffff",
        "on-secondary-container": "#682c00", "surface-tint": "#904d00",
        "secondary-fixed": "#ffdbca", "on-secondary": "#ffffff",
        "primary-fixed": "#ffdcc3", "surface-dim": "#ded9d6",
        "on-tertiary-fixed": "#2a1700", "surface-container-high": "#ece7e4",
        "on-tertiary-fixed-variant": "#653e00", "on-error": "#ffffff",
        "tertiary-fixed-dim": "#ffb95f", "secondary-fixed-dim": "#ffb68e",
        "inverse-primary": "#ffb77d", "on-secondary-fixed-variant": "#763300",
        "error": "#ba1a1a", "tertiary": "#825100", "primary": "#8d4b00",
        "tertiary-container": "#a36700", "on-tertiary-container": "#fffbff",
        "surface": "#fdf8f5", "surface-container-highest": "#e6e2de",
        "on-primary-container": "#fffbff", "on-secondary-fixed": "#331200",
        "tertiary-fixed": "#ffddb8", "on-primary-fixed-variant": "#6e3900",
        "on-tertiary": "#ffffff", "on-primary-fixed": "#2f1500"
      },
      borderRadius: { DEFAULT: "0.125rem", lg: "0.25rem", xl: "0.5rem", full: "0.75rem" },
      spacing: {
        "space-sm": "0.5rem", "space-lg": "1.5rem", "gutter": "1.5rem",
        "gutter-sm": "1rem", "margin-md": "2rem", "space-xs": "0.25rem",
        "margin": "3rem", "space-xl": "2.5rem", "space-md": "1rem", "margin-sm": "1.25rem"
      },
      fontFamily: {
        "headline-lg-mobile": ["Newsreader"], "body-md": ["Manrope"], "label-lg": ["Manrope"],
        "headline-sm": ["Newsreader"], "body-sm": ["Manrope"], "number-metric-lg": ["Manrope"],
        "number-metric-sm": ["Manrope"], "display-lg-mobile": ["Newsreader"],
        "headline-lg": ["Newsreader"], "label-md": ["Manrope"], "headline-md": ["Newsreader"],
        "title-md": ["Manrope"], "display-lg": ["Newsreader"], "title-lg": ["Manrope"], "body-lg": ["Manrope"]
      },
      fontSize: {
        "headline-lg-mobile": ["28px", { lineHeight: "34px", letterSpacing: "-0.01em", fontWeight: "400" }],
        "body-md": ["14px", { lineHeight: "22px", fontWeight: "400" }],
        "label-lg": ["13px", { lineHeight: "18px", letterSpacing: "0.04em", fontWeight: "600" }],
        "headline-sm": ["22px", { lineHeight: "28px", fontWeight: "500" }],
        "body-sm": ["12px", { lineHeight: "18px", fontWeight: "400" }],
        "number-metric-lg": ["40px", { lineHeight: "48px", letterSpacing: "-0.03em", fontWeight: "700" }],
        "number-metric-sm": ["24px", { lineHeight: "30px", letterSpacing: "-0.02em", fontWeight: "600" }],
        "display-lg-mobile": ["38px", { lineHeight: "46px", letterSpacing: "-0.015em", fontWeight: "400" }],
        "headline-lg": ["36px", { lineHeight: "44px", letterSpacing: "-0.015em", fontWeight: "400" }],
        "label-md": ["11px", { lineHeight: "16px", letterSpacing: "0.06em", fontWeight: "600" }],
        "headline-md": ["28px", { lineHeight: "36px", letterSpacing: "-0.01em", fontWeight: "500" }],
        "title-md": ["15px", { lineHeight: "22px", fontWeight: "600" }],
        "display-lg": ["56px", { lineHeight: "64px", letterSpacing: "-0.02em", fontWeight: "400" }],
        "title-lg": ["18px", { lineHeight: "26px", letterSpacing: "-0.005em", fontWeight: "600" }],
        "body-lg": ["16px", { lineHeight: "26px", fontWeight: "400" }]
      }
    }
  }
};

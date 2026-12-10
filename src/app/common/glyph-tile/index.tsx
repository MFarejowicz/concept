import classNames from "classnames";
import { Glyph } from "@/app/data/glyphs";

import styles from "./glyph-tile.module.css";

interface Props {
  glyph: Glyph;
  className?: string;
}

// The picture for one glyph; an icon or a swatch of color
export default function GlyphImage({ glyph, className }: Props) {
  if (glyph.swatch) {
    return (
      <span
        className={classNames(styles.swatch, className)}
        style={{ background: glyph.swatch }}
        aria-label={glyph.label}
      />
    );
  }

  const Icon = glyph.icon!;
  return <Icon className={classNames(styles.icon, className)} aria-label={glyph.label} />;
}

#!/bin/sh
# Assemble the single-file deck from src/ parts.
cd "$(dirname "$0")" && cat src/1-head.html src/2-css.html src/2b-css.html src/3-slides-a.html src/4-slides-b.html src/5-script.html > index.html

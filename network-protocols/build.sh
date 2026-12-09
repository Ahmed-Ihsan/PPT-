#!/bin/sh
# Assemble the single-file deck from src/ parts.
cd "$(dirname "$0")" && cat src/1-head.html src/2-slides.html src/3-script.html > index.html

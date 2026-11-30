#!/bin/sh
# Builds the tiny fonts for the language picker, which names each language in its own script.
# Each file holds only the letters of those names (a few KB), so the first screen no longer downloads
# every script's full font (about 1.4 MB). Rerun after changing a language's native name in shared/langs.ts.
# Needs fonttools with brotli: pip install fonttools brotli
set -e
cd "$(dirname "$0")/.."
src=node_modules/@fontsource-variable
out=src/assets/fonts
mkdir -p "$out"
tmp=$(mktemp -d)

subset() { # name font weight text
  fonttools varLib.instancer -q "$src/$2" "wght=$3" -o "$tmp/$1.ttf"
  pyftsubset "$tmp/$1.ttf" --text="$4" --layout-features='*' --no-hinting --desubroutinize \
    --flavor=woff2 --output-file="$out/names-$1.woff2"
}

subset deva anek-devanagari/files/anek-devanagari-devanagari-wght-normal.woff2 600 'हिन्दी मराठी'
subset beng anek-bangla/files/anek-bangla-bengali-wght-normal.woff2 600 'বাংলা'
subset guru anek-gurmukhi/files/anek-gurmukhi-gurmukhi-wght-normal.woff2 600 'ਪੰਜਾਬੀ'
subset gujr anek-gujarati/files/anek-gujarati-gujarati-wght-normal.woff2 600 'ગુજરાતી'
subset taml anek-tamil/files/anek-tamil-tamil-wght-normal.woff2 600 'தமிழ்'
subset telu anek-telugu/files/anek-telugu-telugu-wght-normal.woff2 600 'తెలుగు'
subset knda anek-kannada/files/anek-kannada-kannada-wght-normal.woff2 600 'ಕನ್ನಡ'
subset mlym anek-malayalam/files/anek-malayalam-malayalam-wght-normal.woff2 600 'മലയാളം'
subset arab noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-wght-normal.woff2 500 'اردو '
rm -r "$tmp"
ls -l "$out"

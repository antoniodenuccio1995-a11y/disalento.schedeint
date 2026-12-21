#!/bin/sh
# Prepara la cartella dist/ per Cloudflare Pages: SOLO i file pubblici dello strumento.
# README, HANDOFF, ROADMAP, test/ e supabase/ restano nel repository privato e non vanno online.
set -e
SITO_URL="${SITO_URL:-https://disalento-schede.pages.dev/}"
VECCHIO='https://antoniodenuccio1995-a11y.github.io/disalento.schedeint/'
rm -rf dist && mkdir dist
cp index.html anteprima.jpg robots.txt logo-disalento.png logo-riquality.png _headers dist/
sed -i "s#$VECCHIO#$SITO_URL#g" dist/index.html
echo "Pronto: dist/ con $(ls dist | wc -l) file, indirizzo $SITO_URL"

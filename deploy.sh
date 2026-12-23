git add -A
git commit -m "update"
git pull --no-rebase --no-edit origin main &&
git push -u origin main &&
npm run build &&
cd dist && rm -rf .git && touch .nojekyll && git init && git add -A &&
git commit -m "deploy" &&
git push -f https://github.com/jssrll01/shaoxcl.git HEAD:gh-pages
cd ~/shao

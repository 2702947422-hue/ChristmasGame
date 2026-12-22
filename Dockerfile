FROM nginx:alpine
COPY music.js home.js index.html catch.html merge.html tree.html ski.html kart.html wonderland.html /usr/share/nginx/html/
COPY vendor /usr/share/nginx/html/vendor
COPY icons /usr/share/nginx/html/icons

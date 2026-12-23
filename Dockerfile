FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html catch.html merge.html tree.html ski.html kart.html wonderland.html /usr/share/nginx/html/
COPY shared /usr/share/nginx/html/shared
COPY home /usr/share/nginx/html/home
COPY games /usr/share/nginx/html/games
COPY vendor /usr/share/nginx/html/vendor
COPY icons /usr/share/nginx/html/icons

FROM node:22-alpine
WORKDIR /app
COPY index.html style.css game.js atmosphere.js detail.js models.js world.js physics.js engine.js speedfx.js cockpit.js features.js ride.js server.js ./
ENV PORT=8080
EXPOSE 8080
USER node
CMD ["node", "server.js"]

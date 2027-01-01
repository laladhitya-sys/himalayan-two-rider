# Himalayan Expeditions two-rider hosting

This folder contains the web game and its Node server. No external assets or package dependencies are needed.

## Publish on Render

1. Put the contents of this folder in the root of a GitHub repository you control. A private repository is fine if you authorize Render to access it.
2. Sign in at https://dashboard.render.com/ and connect that repository.
3. Create a Blueprint from the repository. Review the configuration and select the Free plan. The included configuration selects Singapore.
4. After deployment, open the HTTPS address Render displays. Both riders open that same address.
5. One rider selects Ride with friends, creates a room and shares the six-character code. The other selects Join and enters it.

Render's free service can sleep after inactivity and take about a minute to wake. Rooms disappear if the server restarts. See https://render.com/docs/free for current limits.

## Run locally

With Node.js 18 or newer, run `node server.js` and open `http://localhost:8080`. For remote play, use the hosted HTTPS address.

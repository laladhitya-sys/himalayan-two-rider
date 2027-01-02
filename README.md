# Himalayan Expeditions

A browser-based 3D motorcycle riding prototype with Himalayan 450 and 410-inspired models, a stylized Delhi–Ladakh expedition, and private multiplayer rooms.

## Run

For solo riding, open **Himalayan Expeditions.html** directly in your browser. For multiplayer on Windows, double-click **Start Game** (Windows may hide the .cmd extension). Keep the game folder together, including **Himalayan Server for Two.exe**. The launcher opens the game in your browser once the server starts. If port 8080 is busy, it automatically tries the next available port. Keep the black window open and use the address shown there.

The included Windows server does not require Node.js. If you prefer the alternative Node server, install Node.js 18 or newer and run:

    node server.js

Open http://localhost:8080 in a WebGL-capable browser. No package installation is required. Set the PORT environment variable to use another port.

## Ride

- Choose a bike and select **Start expedition**.
- Choose a starting point to jump directly to Manali, Sarchu or Tanglang La.
- **W / Up** accelerates, **S / Down / Space** brakes, and **A / D / Left / Right** steer.
- **C** cycles chase, wide, first-person and side cameras. Hold the right mouse button and drag in chase or wide view to look around. Release it to return to the centered view. **B** switches bikes. **N** mutes or unmutes the engine. **R** returns you to the road. **Escape** pauses.
- **M** opens or closes the route map. The minimap shows nearby road, landmarks and friends. The full map shows the expedition route and connected riders.
- **Z / X** toggle the left and right indicators. **H** toggles high beam and **F** toggles the auxiliary fog lamps. The normal headlight stays on. The cockpit brake lever moves when braking.
- **E** shifts up and **Q** shifts down. Start in first gear. Neutral is below first. Shift up as RPM rises and downshift as you slow. Tall gears accelerate slowly at low RPM. Over-revving downshifts are blocked.
- Steer into bends and release to straighten the bike. The bike holds its own heading when you release the controls. Slow down before tight bends. Leaving the road reduces traction and speed.
- The engine sound is synthesized from varied combustion pulses with intake and wind. Release the throttle abruptly at high RPM for short exhaust pops and visible flames in the outside cameras. Hold the throttle in neutral to rev the engine. Lower gears and neutral have a pulsing redline limiter. Start the expedition or tap the sound button to enable audio.
- Wind streaks and a wider camera view increase with speed. Snow particles pass the rider on the high mountain sections. The route climbs through greener terrain into snowy, misty mountains, with five river bridges and two tunnels. Birds and 70 km/h road traffic appear along the route.
- Touch controls appear on touch devices.

## Ride with friends

Both riders must open the same server address. Select **Ride with friends**, create a ride, and share its six-character code. Your friend selects **Join** and enters the code. Each room supports two riders.

On the same Wi-Fi, use the host computer's LAN IP address and port, such as http://192.168.1.20:8080. The host firewall must allow the port. For friends on different networks, deploy this Node server to a public host with HTTPS and support for long-lived event streams. The code identifies a room on that server and cannot connect separate localhost servers. No public deployment is included.

The optional **Himalayan Two Rider Host.exe** can run in the background. Use **Stop Two Rider Server.cmd** to stop that host. To start a fresh server visibly, double-click **Start Game**. The launcher displays its chosen port. The included Dockerfile is ready for a hosting provider that supports a single persistent Node instance and server-sent events. Room data resets when the server restarts.

## Scope

The renderer uses a moving golden-hour sky, distance haze, directional shadow maps, ACES filmic tone mapping and sky/ground ambient lighting. Road grain, damp patches and skid marks are generated locally. The bikes use sculpted tank and seat meshes, metallic paint, textured-looking rubber and detailed exhausts. Camera motion, light glow, snow and braking spray are visual effects. The models are handmade approximations and are not manufacturer CAD models.

The renderer reduces shadow sampling and resolution on touch devices. Actual frame rate depends on the device and browser. All visual assets are generated locally, with no downloads required.

## Source and build

The complete editable source is included in this folder. To regenerate the standalone HTML after editing the JavaScript or CSS, run `node build.js` with Node.js 18 or newer. Run `npm test` for the physics, effects, route and multiplayer tests when npm is installed.

The route is a compressed, procedurally generated interpretation of the journey. It has ten times the previous world length and three mountain switchbacks. Locations, altitude markers and distance are illustrative. Nearby terrain is loaded as you ride. The game uses custom 3D models and terrain, with no external assets or map data. The bike shapes are handmade approximations of the Himalayan models. Handling uses a simplified single-track lean and steering model with arcade assists. It does not simulate tire slip or full suspension dynamics. Multiplayer synchronizes rider position, heading, lean, speed and bike choice. Rooms are held in memory and disappear when the server restarts.

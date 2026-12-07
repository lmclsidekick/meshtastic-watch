# Meshtastic Watch in a container: WiFi radios anywhere, USB radios on a Linux host. See "Docker" in README.md.
#   docker build -t meshtastic-watch .
#   docker run -d --name meshtastic-watch -p 127.0.0.1:3000:3000 -v meshtastic-watch-data:/data meshtastic-watch tcp 192.168.1.50

# 1) Bundle the server (TypeScript) into plain JavaScript
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts: nothing needs compiling here, and two Meshtastic packages run `npx only-allow pnpm` on install
RUN npm ci --ignore-scripts
COPY tsconfig.json ./
COPY scripts ./scripts
COPY src ./src
# (the server shares the map's path code: src/state.ts imports public/mesh-paths.js)
COPY public ./public
RUN node scripts/bundle.mjs dist

# 2) The image: only what runs
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
# USB (serialport) comes ready-built for Linux. Bluetooth (noble) is left unbuilt: it can't reach the host's Bluetooth
# from a container, and the server only loads it when a Bluetooth radio is picked.
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY public ./public
# History and the last radio live in /data. The "node" user runs the server and may open USB radios (dialout).
RUN mkdir /data && chown node:node /data && usermod -aG dialout node
USER node
# Listen on every address inside the container, but answer as "this computer only" (publish the port on 127.0.0.1).
ENV DATA_DIR=/data PORT=3000 BIND_ADDRESS=0.0.0.0 THIS_PC_ONLY=1
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/status').then(r=>process.exit(r.status<500?0:1),()=>process.exit(1))"
# Arguments pick the radio, as with npm start: tcp 192.168.1.50 | serial /dev/ttyACM0 | meshcore tcp 192.168.1.60
ENTRYPOINT ["node", "dist/server.js"]

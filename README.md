# Meshtastic Watch
    npm install
    npm start -- tcp 192.168.1.50        # node on WiFi (TCP 4403)
    npm start -- serial /dev/ttyACM0     # node over USB (COM3 on Windows)
    npm start -- ble                     # Bluetooth: first Meshtastic node found
    npm start -- ble Meshtastic_1a2b     # Bluetooth: match by name, id or MAC

Bluetooth notes: Bluetooth must be on and the node not already connected to your phone app.
On macOS, allow your terminal (or VS Code) under System Settings > Privacy & Security > Bluetooth.
When asked to pair, enter the PIN shown on the node's screen (default 123456 on nodes without a screen).
Open http://localhost:3000

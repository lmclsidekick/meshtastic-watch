# Meshtastic Watch
    npm install
    npm start                            # reconnects to the last radio (or pick one on the page)
    npm start -- ble Meshtastic_1a2b     # Bluetooth: match by name, id or MAC (blank = first radio found)
    npm start -- serial /dev/ttyACM0     # USB (COM3 on Windows)
    npm start -- tcp 192.168.1.50        # WiFi (port 4403; use host:port for another port)

Bluetooth notes: Bluetooth must be on and the node not already connected to your phone app.
On macOS, allow your terminal (or VS Code) under System Settings > Privacy & Security > Bluetooth.
When asked to pair, enter the PIN shown on the node's screen (default 123456 on nodes without a screen).
Open http://localhost:3000

On Windows, `run.cmd` does all of this (see [Windows](#windows)). To run it in a container (WiFi and USB radios),
see [Docker](#docker).

## Windows

- **Start it** by double-clicking `run.cmd`, or from a terminal: `.\run.cmd` (add `serial COM4`, `ble` or
  `tcp 192.168.1.50` to pick a radio). The first run installs what it needs. It needs Node.js
  (`winget install OpenJS.NodeJS.LTS`, then open a new window).
- **Settings** (access token, phone alerts, port...): copy `settings.example.cmd` to `settings.cmd` and remove `rem`
  from the lines you want. `run.cmd` reads it every time; it is not shared by git, so tokens stay on your PC.
  In a PowerShell window you can also set one for that window: `$env:ACCESS_TOKEN="..."`.
- **"running scripts is disabled on this system"** when typing `npm start` in PowerShell: use `run.cmd` or
  `npm.cmd start`, or allow scripts for your account once with
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **Bluetooth** needs its module built once (USB and WiFi work without it). Install the C++ build tools, then
  rebuild it:

      winget install Microsoft.VisualStudio.2022.BuildTools --override "--add Microsoft.VisualStudio.Workload.VCTools --includeRecommended --passive"
      npm.cmd rebuild @abandonware/noble

  Rebuild again after reinstalling `node_modules` or upgrading Node (newer npm versions skip install scripts, so it
  is not rebuilt automatically). `run.cmd` says when it is missing.
- **Pair the radio in Windows first** (Settings > Bluetooth & devices > Add device, PIN 123456 unless you changed it).
  Without pairing the radio drops the link about 13 seconds into setup and keeps retrying.
- **USB**: the radio shows as a COM port (e.g. `COM4`). Close other programs using it (the Meshtastic app, a serial
  monitor, another copy of this server) or it reports the port as busy.
  - Watch reads USB radios through Windows' own serial reader (a small PowerShell helper it starts for you; the log
    says `[usb] COM9 through Windows' serial reader`). With the usual Node serial library, ESP32-S3 boards on their
    own USB restart when Watch opens the port, and can come back silent until they are reset; their answers can also
    arrive seconds late. Connecting then times out, again on every retry. To use that library anyway, set
    `USB_READER=serialport` (in `settings.cmd`: `set USB_READER=serialport`).
  - If a radio still won't answer over USB, press its reset button (or unplug it for a few seconds) with Watch
    running: it reconnects once the radio is back.

## Page layout

The page has the node list on the left, the map in the middle, and Messages, Alerts and Traffic on the right. You can
arrange it to suit your screen, and the page remembers your layout on that browser:

- **Hide a side column**: click the ‹ or › tab on the map's edge. Click it again to bring the column back.
- **Resize a column**: drag the thin divider between it and the map, or focus the divider and use the arrow keys.
  Double-click the divider to go back to the default width. The map always keeps at least 320 pixels.
- **Switch between Messages, Alerts and Traffic**: click their tabs at the top of the right column, or use the arrow
  keys on a focused tab. The one open fills the column. The tabs show how many messages are unread, how many alerts
  aren't marked read, and how many packets were heard. The Alerts tab flashes when an alert comes in while another tab
  is open. Each tab has its own address (`#messages`, `#alerts`, `#traffic`), so you can bookmark one.
- **Show the legend**: it starts folded to its title at the bottom right of the map, so it doesn't cover the map. Click
  **Legend** to open it; it stays open until you fold it again.
- **Hide the timeline**: click ▾ at the left of the timeline bar. Click **Timeline ▸** to show it again.
- **Change the colours**: click 🎨 next to **Radio ▾** at the top of the map and pick a theme: **Navy** (the default,
  the phone apps' colours), **Dark red on black**, **Black** (pure black, for dark rooms and OLED screens), **Forest**
  (dark green) or **Slate** (soft grey with violet). The page puts your choice on before it draws, so it doesn't flash
  the default first. Node colours, map links and status colours (green for OK, red for trouble) stay the same in
  every theme.

On a narrow screen (a phone) the columns stack and the dividers are hidden.

## Node list

Each node shows a colored badge with its short name (or the last 4 digits of its id), its name and id, its role and
hardware, and a line of stats: hops (or **Direct**), signal, battery (**Plugged in** on external power), and distance
from your radio. The line above the list counts the nodes known and heard in the last 2 hours.

- **Chips** filter the list: All, Favorites, Heard < 2 h, Direct, Has position (each with its count).
- **Sort** by last heard (favorites first), name, hops, signal, distance or battery. Your radio always stays on top.
- **Search** by name, short name or node id. The filter and sort are remembered.
- Point at a node (or select it) for its **Ping** button; it is always on the node card too.
- **Table** (Nodes header) shows every node's latest readings in one table over the map: role, last heard, hops,
  signal, distance, battery, voltage, channel use, air time, and temperature, humidity and pressure (each node's
  latest sensor reading in the kept history). Only columns some node has reported are shown. Click a column to sort
  (again to reverse; nodes without a value stay last), search by name or id, and click a row to show that node on the
  map. Low batteries (20% or less) are red. It updates as nodes are heard; **Esc** closes it. The sort is remembered.
- **Health** (Nodes header) lists what in the mesh needs a look, from what your radio has heard:
  - **Low batteries**: nodes reporting 20% or less.
  - **Repeaters gone quiet**: repeaters and routers not heard for a day or more while other nodes were (time your
    radio was away doesn't count), until they count as stale.
  - **Repeaters sharing a path ID** (MeshCore): routes name repeaters by the first byte of their key, so with
    hundreds of repeaters some always share one. Listed when the two are within 20 km of each other, where routes
    through them can get mixed up. Giving one a new key fixes it.
  - **One-way links**: a node's neighbor report lists another whose own report doesn't list it back.
  - **Weak links**: hops heard in the last day with a signal under -10 dB.
  - **Busy nodes**: channel use over 25%, or transmitting over 10% of the time.
  - **Failed pings**: the latest ping got no answer and the node hasn't been heard since.
  - **Duplicate names**: different nodes with the same name.

  Click a name to show that node on the map. The report is checked again every minute while it is open (**↻** checks
  now); **Esc** closes it.

### Refreshing nodes

- **↻** (Nodes header) asks your radio to send its node list again, without reconnecting. This stays between the
  app and the radio and uses no mesh airtime. If some nodes haven't been heard for a while, it first offers to
  **clear stale nodes**: nodes not heard in 7 days (change it under ⚙ in the Alerts header, 1 to 365 days).
  Clearing deletes the node and everything saved about it: its messages (sent by it or direct to it), packets,
  telemetry, pings, heard links, neighbor reports and alerts. Favorites and your own radio are never cleared.
  A cleared node that is heard again comes back as a new node.
- **Scan** (Nodes header) broadcasts your radio's details and asks nodes to answer with theirs, so nodes your radio
  hasn't heard yet show up. It uses mesh airtime, so it is allowed once every 10 minutes. Mostly nodes that hear
  your radio directly answer (the firmware limits replies); new ones appear as they come in, and a summary follows
  after 2 minutes.
- **Refresh** (node card) asks one node for its details, position and battery. Any answer within 60 seconds counts;
  each node can be refreshed once a minute.

On the **map** each node is its badge; zoom in (level 13 and closer) and its long name appears beside it. Your radio
is outlined green, the selected node white, and favorites have a star. Click a node (on the map or in the list) for
its card: role and hardware, and its latest **telemetry** as tiles (battery, voltage, channel use, air time, signal,
altitude, and temperature, humidity and pressure from the last 24 hours for nodes with sensors), showing only what
the node has reported. Your own radio opens a card too ("This radio").

## Switching radios

Click **Radio ▾** in the status box (top left of the map) to open the radio panel. It shows the radio in use: its
name and link state, power, firmware, channel use and air time, hardware and role, and **Disconnect**. Below are
**your radios** (the one in use marked **Active**; click another to switch without restarting) and
**＋ Connect another device**, which opens **Scan** for Bluetooth radios nearby, the **USB** ports, and a **WiFi**
address. With no radio selected the panel opens by itself. The server remembers the last radio, so `npm start` with
no arguments reconnects to it.

Each radio keeps **its own history** in `data/radios/<node id>.db` (nodes, traffic, messages, alerts and settings),
since each radio hears its own part of the mesh. A radio's history opens as soon as you pick it, even before it has
reconnected; a radio the app hasn't seen before gets its file once it reports its node id. When the radio changes,
open pages reload so nothing from the previous radio stays on screen. The recent list is in `data/app.json`.

To **remove an old radio** from your radios, point at it and click **✕**, then **Remove**. The radio in use can't be
removed (switch or disconnect first). The page also offers to **delete its saved history** (its file in
`data/radios/`, with its size shown). That is only offered on the PC running Meshtastic Watch, and never while another
entry in the list, or the radio in use, is the same radio (e.g. the same radio over USB and Bluetooth). Otherwise its
history is kept, and comes back if you connect to it again.

Upgrading: the old single `data/mesh.db` is moved to its radio's file on first start. Stop the old server first.
`DB_PATH=/path/to/mesh.db` still forces one shared file for every radio; `DATA_DIR` moves the whole `data/` folder.

## Docker

Meshtastic Watch runs in a container on Linux (including a Raspberry Pi), and on Windows and macOS with Docker
Desktop. With Docker Compose, from this folder:

    docker compose up -d --build

Then open http://localhost:3000 and pick a radio on the page, or set it in `docker-compose.yml` (`command:`). Use
`docker compose logs -f` to see what it's doing and `docker compose down` to stop it. Without Compose:

    docker build -t meshtastic-watch .
    docker run -d --name meshtastic-watch --restart unless-stopped -p 127.0.0.1:3000:3000 \
      -v meshtastic-watch-data:/data meshtastic-watch tcp 192.168.1.50

- **Radios:**
  - **WiFi** radios work everywhere. Use the radio's IP address: names like `meshtastic.local` usually don't
    resolve inside a container.
  - **USB** radios work on a Linux host. Pass the radio through, e.g. `--device /dev/ttyACM0` (or `devices:` in
    `docker-compose.yml`), and start with `serial /dev/ttyACM0`. Docker Desktop on Windows and macOS can't pass USB
    radios through. There, run Meshtastic Watch directly instead, or use the radio over WiFi.
  - **Bluetooth** doesn't work in a container. Picking it shows an error.
- **History and settings** (the last radio, recent radios) are kept in the `/data` volume, so they survive restarts
  and rebuilds. To bring in the history from a copy of Meshtastic Watch run without Docker, start the container
  without a radio, copy that `data` folder in, hand it to the server's user and restart:

      docker compose cp data/. meshtastic-watch:/data
      docker compose exec -u root meshtastic-watch chown -R node:node /data
      docker compose restart
- **Settings** are environment variables (`environment:` in `docker-compose.yml`, or `-e NAME=value`): the same
  ones as without Docker, such as [phone alerts](#phone-alerts) and `RETENTION_DAYS`. Test phone alerts with
  `docker compose exec meshtastic-watch node dist/notify-test.js`.
- **This computer only.** Inside the container the server has to listen on every address, so the image sets
  `THIS_PC_ONLY=1`. The server then still answers only pages opened as `localhost`, and pages on this computer can
  [change the radio's settings](#radio-settings). Always publish the port on 127.0.0.1 (`127.0.0.1:3000:3000`, as
  above): published on every address, other devices could reach it.
- **From other devices:** publish the port on every address (`3000:3000`), set `THIS_PC_ONLY=0`, and set an
  `ACCESS_TOKEN` (see [Access from other devices](#access-from-other-devices)). Inside a container no connection
  looks like it comes from this computer, so the radio's settings are then read-only on every page. To change them,
  switch back for a moment. On a Linux host you can avoid this with `network_mode: host`, plus
  `BIND_ADDRESS: 0.0.0.0`, `THIS_PC_ONLY: "0"` and `ACCESS_TOKEN` (no `ports:`): the server then sees real
  addresses and behaves just as it does without Docker.

## Radio settings

**⚙** (next to **Radio ▾** above the map) or **Settings** in the radio panel opens the Settings screen. It covers the
whole window, so the map and the chat stay as they are underneath. The list on the left jumps to each section; on a
narrow screen it becomes a row of tabs. Changes collect in the bar at the bottom (**3 changes not saved**) until you
**Save** or **Reset**. **×** or **Esc** goes back to the map.

It shows the connected radio's own settings, and changes them without the phone app:

- **Meshtastic:** long and short name; role, rebroadcast mode and how often it announces its name; region, preset,
  hop limit, TX power and whether it transmits at all. Changes go to the radio in one edit, and only the parts that
  changed. Device and LoRa changes restart the radio; the app reconnects by itself. Picking a preset switches a radio
  that used custom radio settings back to presets. A **fixed position** makes the radio send the position you give
  it instead of its GPS's (for a radio without GPS, or one that stays put); turning it off goes back to the GPS.
- **MeshCore:** afterwards the app reads back what the radio took, so a refused value shows as it was, with the
  reason. Settings the radio's firmware doesn't have are left out.
  - **Radio:** name; a **preset** (the same list of regional presets the phone apps offer: picking one fills in the
    frequency, bandwidth, spreading factor and coding rate, and **Custom** shows when they match none); frequency,
    bandwidth, spreading factor, coding rate and TX power. **Client repeat** (newer firmware) lets the radio pass on
    others' packets like a repeater, on the frequencies its firmware allows for that, which its help lists.
  - **Privacy:** who can ask the radio for its battery and basic telemetry, its location, and its sensors: *Nobody*,
    *Only contacts you allow*, or *Everyone*. **Share position in adverts** turns off the position in its adverts
    without clearing it. **Extra delivery confirmations** sends each delivery confirmation more than once, which
    helps on a busy or lossy mesh.
  - **Location & GPS:** the position it advertises (0 and 0 for none), with **Use this browser's location**. For a
    radio with a GPS, **GPS** on or off and how often it reads it.
  - **Contacts:** whether it adds new contacts by itself.
  - **Advanced:** **path hash size** (newer firmware): 1, 2 or 3 bytes for each repeater on a route. Bigger hashes
    mix up fewer repeaters on a large mesh, but every radio on the route needs firmware that knows them.
  - **Actions:** **Sync clock** sets the radio's clock from this PC and says how far off it was. **Reboot** restarts
    the radio (Watch reconnects by itself). **Forget all routes** clears the saved route to every contact, so the
    next message finds a new one. **Remove all contacts** empties the radio's contact list; it can't be undone.
    Watch asks before each of the last three, and shows the progress of the long ones.
- **MeshCore channels & regions (flood scope):** many meshes set their repeaters to pass on only messages tagged
  with their region, so a message sent without one stops at the first such repeater (often the one right next to
  you), while the same radio gets through from the MeshCore app, which tags its messages.
  - **Default region:** the region the MeshCore app uses (e.g. `sea`, without the `#`). Every channel uses it unless
    you pick another for that channel. Newer firmware keeps it on the radio; with older firmware the app keeps it with
    the radio's history and sets it each time it connects.
  - **Regions used around you:** the region names used on your mesh (e.g. `west pnw wa sea`, separated by spaces or
    commas). Traffic rows and messages tagged with one of them show its name (**SEA**, **PNW**...); one tagged with a
    region that isn't listed shows **?**. Your own region is always recognized. A packet only carries a code worked out
    from the region name, so a region can't be named unless it is listed. The list is kept with the radio's history.
  - **A region per channel:** each channel has a menu: **Default**, **No region**, or one of the regions used around
    you. Messages, photos and photo requests on that channel go out tagged with it: Watch sets the channel's region,
    sends, and puts the default back, as one step, so nothing else goes out in it. **No region** sends untagged; it is
    offered on firmware 12 or later, or when the radio's firmware can't keep a region (on firmware 11 the radio falls
    back to its saved region instead). The choices are kept with the radio's history, by channel name.
  - Under each channel message a small tag shows the region it was tagged with (**sea**, **region ?**, or
    **no region** for one of yours sent untagged), and the message box says which region it sends in
    (*Message Hikers… · region pnw*).
- **MeshCore command line:** a section of its own, for firmware that has a command line (the phone apps' command
  screen uses the same one). Type a command (`ver`, `get radio`, `get tx.media`...) and its reply shows below. The firmware's documentation lists
  them: `help` works only in a USB text terminal, not here. It goes
  over the connection Watch already has, so Watch stays connected and the radio keeps working. Commands that restart,
  turn off or erase the radio are asked about first. Watch never asks for the radio's private key (`get prv.key`).
  A reply goes only to the page that sent the command, and only a page on the PC running Watch can send one.
  Firmware without a command line says so.

**Use this browser's location** (next to the position fields) fills in the latitude and longitude from the browser.
The browser asks first. Its position comes from Wi-Fi or the computer's location services, so check it is close enough
before you **Save**. Browsers only share a location with a secure page, which `http://localhost` counts as, and that
is where the settings can be changed anyway.

**Appearance**, last in the list, picks the page's colour theme (the same as **🎨**) and whether
distances show in miles or kilometres (miles at first for a US browser). It is kept in the browser, not
on the radio, so it is there for every radio and also on a PC that can't change the radio's settings.

A changed field is highlighted until you **Save** or **Reset**. Fields marked *may restart the radio* do that.
Every node you talk to needs the same region and preset (Meshtastic) or the same frequency, bandwidth, spreading
factor and coding rate (MeshCore), so change those with care.

Anyone who can open the page can **see** the settings, but only a page opened **on the PC running Meshtastic Watch**
can change them. From a phone or another computer the form and its actions are read-only. (Behind a reverse proxy on the same PC,
every page counts as local: don't use one if others can reach it.) In Docker, see [Docker](#docker).

## MeshCore radios

The app also works with radios running **MeshCore companion** firmware, over **Bluetooth**, **USB** or **WiFi**
(whichever your firmware build supports). MeshCore is a separate mesh that doesn't talk to Meshtastic. In the radio
panel, open **＋ Connect another device** and choose **MeshCore**, then **Scan** for Bluetooth radios, pick the USB port,
or enter the WiFi address (port 5000 unless you give another). From the command line: `run.cmd meshcore ble`,
`run.cmd meshcore ble MeshCore-1234` (a name or id), `run.cmd meshcore serial COM5` or `run.cmd meshcore tcp 192.168.1.60`.

Bluetooth: a radio takes one Bluetooth connection at a time, so close the MeshCore app on your phone first. If the
radio asks for a PIN (shown on its screen, or 123456 by default), pair it once in Windows Bluetooth settings.

What you get for a MeshCore radio:

- **Nodes** are the radio's contacts: name, type (Companion, Repeater, Room, Sensor) and position, on the map and in
  the list. A node that advertises is added or marked as heard. MeshCore has no short names, so the badge uses the
  first four letters of the name. ↻ re-reads the contacts. **Hops** come from the route your radio knows to each
  contact (Direct, or N hops; blank while it has none), so the **Direct** filter works too.
- **Messages** on its channels and direct messages, in and out. A direct message shows as delivered once the other
  node confirms it; a channel message counts the repeats of it heard from repeaters passing it on. Someone else's
  message shows on its card how it came ("direct", "2 hops") and, on a channel, how many more copies of it repeaters
  passed on after the first ("2 hops · 3 repeats"). Channel messages only carry the sender's name, so a sender that
  isn't in the contacts is shown by that name.
- **This radio's battery** (read every 5 minutes; this also notices a radio that stopped answering), firmware and model.
  On newer firmware also its **channel use** and **air time TX** (from its airtime counters, so the first reading comes
  after 5 minutes), which feed the busy-channel alert, and the **noise** floor it hears.
- **The radio's clock**: MeshCore stamps adverts and messages with it, and a radio without a clock chip loses it
  when it restarts. On connect, the app sets it from the PC's clock when it is off by more than a minute.
- **Advert** (the Scan button) sends your radio's advert across the mesh, so nodes that hear it can add you and see
  where you are. MeshCore can't ask other nodes to announce themselves. Once every 10 minutes.
- **Alerts and phone alerts** as for Meshtastic: new nodes, quiet and back, low battery for this radio, messages,
  keywords, link down. Favorites are kept in the app (MeshCore radios don't store them).
- **Ping** on the node card. MeshCore has no ping, so it uses what the firmware offers, and shows the round trip and
  the route there and back like a Meshtastic ping. A **repeater or room server** gets a trace: out along a route to
  it and back the same way, with the signal at each hop; they forward it without a login. A trace can't flood, so it
  needs a route: the one your radio knows, else the way the repeater's own advert last reached your radio (the app
  learns these as adverts arrive, keeps them with the radio's history, and shows the hop count in the node list).
  With neither, it can only reach a repeater in direct range; repeaters advertise every few hours, so try again
  later. When a trace gets no answer, the card shows the route it was sent along ("Tried: …", with "?" and the
  key byte for a repeater not known by name) and the map draws it as a faint dashed line; where it stopped isn't
  known, because a trace that doesn't come back says nothing. A **companion or sensor** gets a path discovery: it answers with the route there and the route its answer
  took back (no signal readings), but only if its owner lets it share basic telemetry. Its request floods the mesh,
  so the app waits at least 30 s for the answer. One ping every 30 s.
- **Traffic**: every packet the radio hears, in the Traffic list, the legend counts and the heard links on the map.
  Each MeshCore packet type has its own color, and the legend says what each one is (advert, channel or direct
  message, request, response, ack, path, trace, anonymous request, group data, multipart, control, raw custom).
  A Traffic row shows, on one line: the type, the hops (**3→**; **0–3→** when its copies came through different
  numbers of repeaters; **rt→** when it came along a set route), for an advert whether it was a **flood** (across the
  mesh) or **nearby** (only to nodes in direct range, never passed on), the region it
  is tagged with, **👁 N** when it was heard N times, who sent it and to whom, and how long ago (**12s ago**). Point at
  a row's names to see all of it, with the relay and signal. Repeaters pass each packet on, so the radio often hears
  it many times: it is listed once, with the 👁 count, and every repeater it came through still shows as a heard link. Who sent it: adverts carry the sender's key (and name); channel messages
  on your radio's channels are opened to read the sender's name; direct messages, requests and paths name nodes only
  by the first byte of their key, used when exactly one known node matches. Otherwise Traffic shows the start of
  its key instead (**a3**), as the MeshCore app does, and "unknown" only when the packet doesn't say (acks, channel
  messages on channels your radio doesn't have). A message's route names each repeater it passed the same way, by
  the start of its key (**d0**, or **d058** when the mesh uses longer IDs); point at one to see its name, and **?d0**
  means no known repeater, or more than one, has that key start.
  **MediaMesh firmware**, which also listens on a second radio (radio2): packets heard there are tagged **MM**, and
  a menu at the top of Traffic shows all of them, only the main radio's, or only MediaMesh's. It appears once the
  second radio hears something. A packet heard on both is tagged and shown under both.
  On the map, a packet the second radio heard moves as a hollow pink dot along a pink dotted line of rings, a link
  only the second radio heard is pink and dotted, and the legend
  gets a **show radio** menu (both, main radio, MediaMesh) for the moving packets and the heard links; point at a
  link to see which radio heard it. Nodes the second radio heard directly get a **MediaMesh** filter in the node
  list, and their card says when ("Heard on MediaMesh 2m ago").
  **Photo pieces** don't say who sent them, so Watch names whoever announced the photo (its `VI1` message), and
  for a request for pieces, the node whose key it carries. With the sender known, the map draws a piece's whole
  route: the sender, each repeater it passed, then your radio.
- **Click a Traffic row** to see who sent it: its card opens and the map zooms to it. A sender known only by the name
  in its message (not in your node list yet) is looked up in the node search instead.

**The radio's contacts.** A MeshCore radio keeps a limited number of contacts (the node list says how many, e.g. "92 of
100 contacts on the radio"). Nodes it hears advertising that aren't in its contacts (its list is full, or it is set to
add contacts by hand) still show as nodes, dimmed and marked **Not in your radio's contacts**; the **In radio** filter
lists only the contacts.
- **Add to radio** on a node's card adds it to the radio's contacts (with the name, type and position the app knows),
  so you can message and ping it. When the list is full the radio refuses: remove some first.
- **Remove from radio** takes it off the radio's list. It stays in the app with its history, and can be added back.
- Clearing stale nodes (↻) also removes them from the radio's contacts.
- When the radio drops a contact to make room for a new one (newer firmware), the app marks it.

**Repeaters and room servers** can't be connected to directly (their USB port is a text console, and the app says so):
connect your companion radio, and reach them over the mesh. Their node card has **Log in**, with a password (leave it blank to log in as a guest,
where the server allows it). The password is sent to that node only: the app never stores or logs it. The radio
forgets logins when it reconnects, so log in again after that.
- A **room server** then sends its members' posts. They show under **Direct** in the room's conversation, each with its
  author's name ("Alice in Trail Room"); reply there to post to the room.
- **Status** (once logged in) asks a repeater or room server for its battery, uptime, noise floor, the signal of the
  last packet it heard, packets in and out, and air time. Its battery and uptime also go to its history (the battery
  chart on its card).
- **Route** (under the login) chooses how its login, status requests and Manage commands go:
  - *Direct*: along the path your radio has saved for it (what MeshCore does on its own). With none saved, the
    radio floods, and saves the path the answer came back by.
  - *Flood*: the radio's saved path is cleared before each send, so it floods every time. That's slower and busier
    for the mesh, but it reaches the repeater wherever it is, for example when the saved path has gone stale.
  - *Set path*: the repeaters to go through, each by the start of its key in hex, the first one from your radio
    first (`a1,b2`). Use 4 or 6 hex digits per hop for firmware with longer hop prefixes. Leave it blank for a
    repeater in direct range. The path is written to the radio's contact before each send.

  The choice is kept for each repeater with the radio's history. After logging in, the card says whether the login
  went by flood or along a path.
  Contacts have the same choice, for messages: see **Sending along a set path** below.
- **Manage** (logged in as admin) opens the repeater or room server in the radio panel, over the mesh. Each reading
  or change is one of its text commands, usually answered in a few seconds; a command with no answer within 30
  seconds or so is sent once more, and an answer to either is taken. Each command and how long its answer took is
  shown in the server's window (values set aren't, as one may be a password). Managing it is only possible on the PC
  running the app (others see the Manage button but can't send).
  - **Settings**: its name, owner info, the position it advertises (with *Use this browser's location*), its radio
    (frequency, bandwidth, spreading factor, coding rate: these take effect when it restarts, and if they no longer
    match your radio's you lose contact with it), transmit power, repeating on or off, the most hops it passes a
    flood on, how often it advertises, its guest password, and whether guests need one. They are read when the panel
    opens (*Read again* to refresh). Only the settings changed are sent; each one's answer is shown, and one that got
    no answer stays changed to try again. Settings its firmware doesn't have are left out.
  - **Actions**: send a flood advert or a nearby (zero-hop) advert, set its clock to this PC's time, clear its stats,
    or restart it (it asks first).
  - **Command line**: any repeater command (`get radio`, `neighbors`, `ver`, ...), with its reply. Firmware updates,
    erasing it, its private key, access lists and regions aren't in the panel: use the command line for those.

What's not there: MeshCore has no neighbor reports, so those are hidden, and so is refreshing one node.

### Teams

Some MeshCore apps and radios track a team on a private channel: each member's phone (or standalone radio) sends
position beacons and alerts there. When your radio has that channel too, Meshtastic Watch shows them:

- **On the map**, a teammate's node has a ring in its team colour, and turns red and pulses while its SOS is active.
  Its row in the node list gets a dot in the same colour, and the **Team** filter shows only teammates.
- **Its card** has a Team section: callsign, role and status, battery, speed and heading, when it last beaconed and
  on which channel. A teammate's position comes from its beacons, so it moves on the map as they do.
- **Alerts:** an SOS / 911, In contact, Ring the bell or other team alert raises an alert (and a phone alert, if set
  up), and so does its cancel, once each however often it is repeated. Turn them off with **Team alerts** in the ⚙
  of the Alerts list. They aren't muted along with a channel's keyword alerts.
- **Text beacons** (`#TEL:` channel messages) also move the node with the sender's name.

Watch only listens: it never sends team traffic. Markers, reports and drawings aren't shown (yet).

### Voice clips, photos and markers in chat

Some phone apps send voice clips, photos, GIFs and map markers as coded text in an ordinary message. The Messages
list shows what each one is instead of the code: **🎤 Voice message**, **🎤 Push-to-talk**, **📷 Photo**,
**✏️ Drawing**, **🎬 Video** or **GIF**, with any caption. Watch plays voice clips on MeshCore channels (below) but
not videos: open those in the app. GIFs play
in the list (see [GIFs and pictures](#gifs-and-pictures)). Hover
one to see the code it was sent as. A **📍 Map marker** or **📍 Waypoint** shows on the map when you click it.
Alerts and keyword alerts use the same labels.

**🖼 Media**, next to the message search, lists every photo, voice clip, video, GIF and map marker in the saved
messages, newest first, with who sent it and where. Click one to open its conversation at that message; click a
marker's label to see it on the map. **Close** (or 🖼 Media again) goes back to the channel.

#### Photos on a channel (MeshCore)

A photo message (`VI1:`) only announces the photo: each phone that wants it asks for it, and the sender sends it in
pieces. When the sender can't be reached directly, the request and the pieces are flooded on the channel the photo
was posted in, so every radio with that channel hears them. Watch keeps those pieces (only for photos and videos a
message announced) and shows the photo under its message once all of them are in:

- From the first pieces, a small blurry preview shows while the rest is on its way, with how many pieces are in
  (**📥 12 of 31 pieces heard**). Click the photo to see it larger.
- A video (`VV1:`) shows only its preview: Watch can't play videos.
- **📥 Get photo**, under a channel photo that isn't all here, asks for the missing pieces the way the phone apps do:
  a request flooded on that channel, answered on it by whoever has the photo. Watch asks again for what's still
  missing while answers keep coming, and says so when no one answers (the photo is old, or no one who has it is in
  reach). Each ask uses some of the channel's airtime, so Watch only asks when you click. If your radio is set up
  for MediaMesh (a second frequency for photos and voice, set in a phone app), the request and the answer go there.
- Pieces a phone sends straight to your radio (along a route, not on the channel) are kept too: phone apps answer
  that way when they have a route to the radio that asked. Pieces sent straight to another radio can't be heard,
  and Watch can't yet ask for photos someone sent you in a direct message.
- The photos are AV1 pictures, decoded by the browser (WebCodecs): current Chrome and Edge can, some other browsers
  can't. The pieces are kept in the history with the messages.

**Sending one.** **📷** (next to **GIF**) on a channel tab, or in a direct message, opens **📷 MediaMesh photo**:
Watch encodes the picture as the phone apps do, at their four detail levels, and sends it the same way:

| Detail | Bytes | Pieces | On air, about |
|---|---|---|---|
| **Standard** (picked first) | 2,750 | 18 | 15 s |
| **More detail** | 5,500 | 36 | 30 s |
| **Sharp** | 11,000 | 71 | 1 min |
| **Super Sharp** | 38,500 | 247 | 4 min |

- Each photo carries a small preview first, so listeners see something from the first two pieces. Watch tries sizes
  up to 768 px (1,024 px for Super Sharp) and keeps the one that looks best in the level's bytes. That takes a few
  seconds, in the background. The dialog shows the photo as listeners will see it, its size, pieces and air time.
  Add a caption if you like: it goes in the announcement, cut to what fits.
- **Send** posts the announcement on the channel, then about a second later sends every piece, one at a time and
  spaced for the repeaters around (under the photo: **📤 Sending 12 of 18 pieces…**). Listeners who miss some
  pieces ask for them, and Watch answers with those, on the same channel (**📤 Answering a request**). It answers a
  few requests per photo every 10 minutes at most, for as long as the photo is in the history.
- **In a direct message** (click a node, then **📷**), Watch sends only the announcement, as the phone apps do:
  **📤 Sent: the pieces go when their app asks for them**. Their app asks, straight to your radio along its route, or
  with a hidden message (`VR3:`, never shown in the chat) when it has no route; Watch then sends the pieces along
  the route back to their radio (raw data, which can't be flooded). After a hidden message, the radio learns that
  route within seconds; Watch waits up to 25 s for it, and says so under the photo when none came. Only that contact
  is answered, and a photo sent in a direct message never goes out on a channel.
- Photos only go out on MediaMesh, the radio's second radio (radio2) set up for photos and voice: Watch asks the
  radio first (`get tx.media` on its command line) and refuses when the photo would go out on the main mesh, where
  it would hold up everyone's messages. Firmware without a command line can't say, so Watch doesn't send photos with
  it. Photos aren't sent on the Public channel either, as phone apps don't.
- Encoding needs a browser that encodes AV1 (WebCodecs): current Chrome and Edge do. Elsewhere, and in replies,
  **Small picture (one packet)** is still there (below).
- Only from the PC running Watch, like changing the radio's settings: a photo takes the channel's air for a while.

#### Sending along a set path (MeshCore)

Normally the radio picks how things travel. You can choose the repeaters instead, each by the start of its key in hex,
the first one from your radio first (`a1,b2`). **🧭** by the message box goes to the setting for the contact or channel
you're writing to. A contact has to be in your radio's contacts first (**Add to radio** on its card).

Typing brings up the repeaters your radio has heard, by key or name, with how far away each is and when it was last
heard: pick one, then the next. For messages, the first list starts with repeaters heard directly; for photos and voice
clips, with the ones heard on MediaMesh. It shows what was heard, not whether two repeaters can hear each other.

| What | Where to set it | Longest path |
|---|---|---|
| Direct messages | The contact's card, **Message route**: *Direct*, *Flood* or *Set path* | 63 repeaters |
| Photo pieces to a contact | The contact's card, **MediaMesh route**: *Automatic* or *Set path* | 8 bytes (8 repeaters as `a1`, 4 as `a1b2`) |
| Photo and voice pieces on a channel | **Settings > Channels & regions**, the channel's **photo & voice path** | 4 bytes (4 repeaters as `a1`, 2 as `a1b2`) |
| Texts on a channel | Not possible: MeshCore radios always flood them | |

- Messages and photos have separate paths because MediaMesh is another frequency: the repeaters that carry your
  messages may not be on it. A photo's announcement is a message, so it goes the message's way.
- The path limits come from the radio: a full piece nearly fills the largest frame it takes.
- On a channel, only radios in range of the path's last repeater get the pieces (`direct`: only those in range of
  yours), including the answers to people asking for missing ones. Leave it blank to flood them to everyone.
- There's no fallback: when a repeater on the path is off, the message isn't delivered (**No delivery confirmation
  along the path set for it**). Small one-packet pictures and **Get photo** requests on a channel still flood.
- The MediaMesh and channel paths can only be changed on the PC running Watch. All are kept with the radio's history.

#### Voice clips on a channel (MeshCore)

A voice message (`VE3:`) works like a photo: the message announces the clip, and the pieces follow on the channel
(or on MediaMesh) when someone asks. Watch keeps the pieces of clips announced on a channel and plays them under the
message:

- **▶ 0:12** plays the clip, decoded in the page with Codec2 and cleaned up for listening the way the phone apps do
  (levelled, filtered, softly limited). It keeps playing while new messages come in; click again to pause.
- A clip that isn't all here plays anyway: each missing piece is a moment of silence, as in the phone apps
  (**📥 5 of 8 pieces heard: the missing ones play as silence**). **📥 Get voice clip** asks for the rest, the same
  way as **📥 Get photo**.
- Clips recorded in the phone apps' newer Mimi mode (`VM1:`) are labelled but can't be played in Watch.
- Clips in direct messages aren't played yet.

**Recording one.** **🎤** (next to **📷**) on a channel tab opens **Send a voice clip**. **● Record** asks the
browser for the microphone; **■ Stop** ends it, and it stops by itself at 20 seconds. Watch prepares the sound as
the phone apps do (removes rumble, evens the level, gates background noise) and encodes it as Codec2 1200, the
phone apps' default: about 150 bytes a second, one piece per 1.04 s. Listen to it, add a caption if you like, then
**Send**. It goes out like a photo: the announcement, then the pieces, answered again when listeners ask.
The same rules as photos apply: only on MediaMesh, never on the Public channel, and only from the PC running Watch.
Browsers only let a secure page use the microphone, which `http://localhost` counts as.

Codec2 is the open speech codec by David Rowe, built from its official source (release 1.2.0) to WebAssembly with
Zig by `scripts/build-codec2.py`. The build is reproducible: `public/vendor/codec2/NOTICE.md` has the steps and the
file's checksum, which a test checks. Codec2 is under the LGPL 2.1 (`public/vendor/codec2/COPYING`): you can build
your own copy from the same or a changed source and put it in place of `codec2.wasm`.

#### MeshCore Open's small pictures

MeshCore Open can squeeze a small picture (up to 256×256, with a limited palette) into a single message. Watch shows
these under their message, drawn bigger pixel by pixel when they're tiny:

- Sent on a channel, they usually go out as channel data rather than text. Watch keeps them as the same `im3:` text
  the app sends when it can't use channel data, so they're saved, searched and listed in **🖼 Media** like any
  message. Sent as a direct message, they arrive as that text anyway.
- Watch uses MCOimg's own decoder (MIT, vendored unchanged in `public/vendor/mcoimg/`, see its `NOTICE.md`). The
  page loads it the first time a picture shows.
- Drawings (`im4:`, **✏️ Drawing**: MCOimg v4, made of lines, shapes, text and small picture layers) show under
  their message too, drawn sharp at about 160 px. Watch decodes them with MeshCore Open's own decoder, compiled from
  its Dart source to JavaScript unchanged (`tools/mcoimg-v4/build.sh`), and draws them the way MeshCore Open's
  painter does. Text in a drawing uses Inter when the computer has it, otherwise a similar font, so line breaks
  can differ slightly from the app. Hover a drawing to see its size, and who it was drawn for if the sender named
  someone.

**📷**, next to **GIF** (MeshCore radios only), sends one. Choose a picture, or paste one into the message box, and
Watch fits it into a single message:

- **Best fit** tries sizes up to 64 px and 16, 8, 4 or 2 colours, and keeps the version that looks closest to the
  original. That takes a few seconds, in the background. Then change **Size**, **Colours** or **Dither** to taste:
  the preview and the byte count update, and **Send** works once it fits.
- On a channel, with firmware that sends channel data (version code 11 and newer), it goes out as channel data,
  the way MeshCore Open sends pictures. That leaves room for about 160 bytes of picture. Otherwise, in a direct
  message, or as a reply, it goes out as `im3:` text, which holds fewer bytes. Either way MeshCore Open and Watch
  show it.
- Expect something small, about 24 to 48 px: the format squeezes a picture into one radio packet. Simple pictures
  (logos, icons, a few flat colours) come out larger and sharper than photos.

**✏️**, next to **📷** (MeshCore radios only), draws one to send, as MeshCore Open's drawings are made:

- Tools: **✏️** pen (freehand), **╱** line, **▭** box, **◯** oval and **T** text (type it, then click where it goes),
  in 16 colours, with a line width and **Fill** for boxes, ovals and closed pen shapes. **Undo** (Ctrl+Z, redo
  Ctrl+Shift+Z), **Clear**. The canvas is 96×72; choose 64×48 (fewer bytes) or 128×96 before you start.
- Each change is encoded with MeshCore Open's own encoder, and the byte count says whether it still fits in one
  message. A drawing costs bytes per shape and per point, not per pixel: a few shapes and a short word fit easily.
  Freehand lines are simplified as you draw them.
- It goes out like a picture: as channel data on a channel when the firmware can, otherwise as `im4:` text.
- A picture or drawing sent while replying goes out as its own message: MeshCore Open shows it only when it's the
  whole message, and a reply would start with `@[name]`.

Team beacons and the apps' own requests (`#TEL:`, `#T:`, `#CAP:`, `#WRC:`, `VR3:`) aren't chat, so they're hidden
from the Messages list and don't count as unread. A line at the bottom of a channel says how many are hidden;
**Show** brings them back (remembered in this browser).

## Access from other devices

By default only **this computer** can open the page: the server listens on 127.0.0.1 and only answers requests
addressed to `localhost` / `127.0.0.1`, and the page's live connection (WebSocket) is refused when it comes from any
other website open in your browser. So nothing else on your network, and no other site you visit, can read your mesh
or send messages from your radio.

To use it from a phone or another computer, open it to the network **with an access token** (a password for the page,
at least 8 characters; a long random one is best):

    # macOS / Linux
    BIND_ADDRESS=0.0.0.0 ACCESS_TOKEN='a-long-random-secret' npm start
    # Windows PowerShell
    $env:BIND_ADDRESS="0.0.0.0"; $env:ACCESS_TOKEN="a-long-random-secret"; npm start

The server prints the address to open from other devices (e.g. `http://192.168.1.20:3000`). Each browser signs in
once on a small sign-in page and stays signed in for 30 days; `/logout` signs out. Scripts can send the token as an
`Authorization: Bearer <token>` header instead. After 5 wrong tries from the same address, sign-in waits 15 minutes.
Windows may ask whether to allow Node.js through the firewall; allow it on private networks only.

- `ACCESS_TOKEN` also works on its own (this computer only, but behind a sign-in).
- Without a token, `BIND_ADDRESS=0.0.0.0` lets anyone who can reach this computer use the page; the server prints a
  warning when started that way.
- The connection is plain `http`, so the token and your mesh traffic are readable on the network: use it on a network
  you trust (home WiFi, a VPN such as Tailscale), not on public WiFi or the internet.

## Connection and reconnecting

The web page starts right away; the radio connects in the background. The status box (top left of the map) shows
the radio's state: connecting, loading node data, connected, or disconnected with a countdown to the next retry.
If the link drops (out of Bluetooth range, node rebooted, WiFi blip, USB unplugged) the server reconnects by itself,
waiting 2s, 4s, 8s ... up to 60s between attempts. Nodes, links and messages already on the page are kept.

- Quit with **Ctrl+C**: it releases the radio cleanly so the next start (or your phone) can connect.
- Avoid **Ctrl+Z**: it only pauses the server, keeps port 3000 busy, and the page will hang. If you did, type `fg`, then Ctrl+C.
- Run a second copy on another port with `PORT=3001 npm start -- ...`
- `GET /api/status` returns the radio link state as JSON.
- **A slow MeshCore radio.** The app asks the radio one thing at a time. Anything that takes a second or more from
  asking to answer is logged in the server window, with how long it waited in line, behind what, and how long the
  radio took to answer:
  `[meshcore] slow: "send" waited 0.0s in line, then the radio took 4.1s to answer`.
  When it waited in line, other commands were ahead of it. When the radio took long, the radio itself was slow to
  answer. For example, firmware with a second radio profile (MediaMesh radio2) answers in 1–14 s while it alternates
  between frequencies, so messages are slow to show "✓ sent".
- **A MeshCore radio slow to connect.** Each time it connects (or fails to), the server window shows how long each
  stage took: opening the link (over Bluetooth: searching for the radio, connecting, finding its services,
  subscribing), the handshake, then each setup step:
  `[meshcore] connected over Bluetooth in 9.8s — link: search 4.1s, connect 1.2s, find its services 0.6s, subscribe 0.2s, handshake 0.3s; setup: its own details 0.3s, device info 0.2s, region 0.2s, clock 0.4s, channels 1.5s (8 slots), battery 0.2s`.
  A stage that never finished ends "(no answer yet)", and one that went wrong ends "(failed)".
- **Reading a MeshCore radio's contacts.** Over Bluetooth, each contact takes about 0.13 s (a few hundred: half a
  minute). So the app saves the list, and on later connects asks the radio only for the contacts changed since:
  `contacts 0.4s (269, 3 changed)`. It reads them all again when the radio has a different number of contacts than
  saved, when the radio's clock was wrong, and when you refresh the node list (↻). The contacts are read after the
  radio shows as connected, so the app is usable meanwhile (the nodes are shown from last time); the server window
  then shows `[meshcore] contacts 3.0s (339, 22 changed), read after connecting`. Messages waiting on the radio are
  fetched first, so they don't wait for the contacts. Something sent to the radio during the read waits for it to end.

Code layout: `src/server.ts` (startup), `src/radios.ts` (current radio session, per-radio history), `src/connections.ts`, `src/app-config.ts` (recent radios), `src/device.ts` (radio connection + reconnect), `src/state.ts` (nodes, pings,
favorites), `src/db.ts` (history), `src/alerts.ts` (favorite alerts), `src/web.ts` (page + WebSocket), `src/access.ts` (who may use the page), `src/transport-ble.ts` (Bluetooth).

## Messages and channels

The Messages box has a tab for each channel configured on your radio, named like the Meshtastic apps do (the
primary channel shows its preset, e.g. **LongFast**, when it has no name), plus **Direct** for direct messages in
both directions. Tabs show how many unread messages arrived since you last opened them.

A conversation reads like a chat in the phone apps: oldest at the top, newest at the bottom next to the box you type
in. Your messages are blue bubbles on the right. Everyone else's are on the left, under their name and a round
avatar in that node's colour (the same colour as its badge and map marker). A run of messages from one sender within
five minutes sits together under one name. Each bubble has its time and, below it, how it arrived (hops, repeats) or
how yours went out. A line marks where each day starts (**Today**, **Yesterday**, then the date). The list stays at
the newest message as new ones come in, unless you've scrolled up to read older ones.

### GIFs and pictures

**GIF**, next to **Send**, searches GIPHY (an empty search shows what's trending). Click a GIF to send it where the
message box would: the open channel, the person you're writing to, or as a reply. Whatever you were typing stays
in the box.

- On a MeshCore radio a GIF goes out as `g:<GIPHY id>`, the way MeshCore Open sends them, so MeshCore Open shows
  it as the GIF. On Meshtastic it goes out as its GIPHY link, which the Meshtastic apps show as a link.
- The Messages list plays GIFs sent either way, and GIPHY links pasted by hand. Showing them needs the computer
  viewing the page to be online.
- Links in messages can be clicked (they open in a new tab). A link to a picture (`.jpg`, `.png`, `.gif`, `.webp`)
  gets a **🖼 Show picture** button. The picture loads only when you click it, because loading it tells that site
  this computer's address, and anyone on the mesh can send a link.

GIF search needs a free GIPHY API key. The first time you click **GIF** on the PC running Watch, the panel says how
to get one at [developers.giphy.com](https://developers.giphy.com/dashboard/): paste it there and it's kept in
`data/app.json`. **GIPHY key** in the panel changes it, and saving an empty key removes it. Pages on other devices
can search once the key is set, but never see it: the search goes through Watch. You can also set the key with the
`GIPHY_API_KEY` environment variable (handy with Docker); it then can't be changed from the page.

A free key allows only so many searches an hour, so Watch keeps each search's results for 10 minutes.

### Adding channels (MeshCore)

With more channels than fit, **‹** and **›** appear at the ends of the row: click them, or turn the mouse wheel over the
tabs, to scroll along it (swipe on a touch screen). On a focused tab, the left and right arrow keys open the channel
beside it. The open channel's tab is scrolled into view.

**+** after the tabs opens **Channels**: the channels on your radio, and adding one in a free slot.

- **Hashtag**: type a name like `#seattle`. Everyone who adds the same name is on the same channel: its key comes
  from the name (A-Z are lowercased, so `#Seattle` and `#seattle` are one channel). Letters, digits, `-` and `_`.
- **New private**: give it a name, and a new random key is made. Use **Share** to pass the key on.
- **Join with key**: a private channel someone shared, from its name and its key (32 hex digits; spaces and dashes
  in a pasted key are ignored).
- **Paste a link**: a `meshcore://channel/add?name=…&secret=…` link, as the MeshCore apps share a channel (and as a
  channel QR code holds).
- **Public**: the well-known channel every radio starts with, when your radio doesn't have it.

Each channel shows its kind (🌐 public, # hashtag, 🔒 private) and slot. **Share** shows its key and a link to pass
on; **Rename** gives a private channel another name (its key stays, so it stays the same channel); **Remove** takes
it off the radio after asking (its saved messages stay in the history). Watch won't add a channel the radio already
has (same key, or same name), and picks a free slot whose old messages aren't in the history when it can, so a new
channel doesn't show another's messages. Channels can only be changed, and keys shown, on the PC running Watch.

- **Message size:** radios count a message in bytes (letters and digits 1, accented letters 2, emoji 4). As you
  type, the box shows the bytes used and the room left, orange near the limit and red over it; the app won't send a
  message the radio can't. Meshtastic takes 200 bytes. MeshCore takes 160, and on a channel that includes your radio's
  name and ": " in front (a reply also has "@[Name] "); over that the radio itself would silently cut the end off.
  Sending several messages quickly is fine (the radio sends them one at a time as airtime allows), but on a busy mesh
  repeaters may miss some: the box says so, and **⤳** on a message shows which ones they passed on.
  Past about 80 bytes the box also notes that the message is long. A long message stays on the air several times as
  long as a short one, so on a busy mesh it is more likely to collide with other traffic or be lost on a weak link,
  and it reaches less far. Under about 80 bytes, or two shorter messages, gets further.
- Typing in a channel tab sends to that channel. Click a node to send it a direct message (the box switches to
  Direct after sending); click the map to cancel.
- On the **Direct** tab you can reply right away: it goes to the last person you messaged with. Click any message
  in Direct to reply to that person instead.
- **Reply and react:** point at a message for **↩** (reply) and **☺** (react: 👍 ❤️ 😂 😮 😢 🙏). A reply goes where
  the message was (its channel, or that person) and shows the message it answers above it; click that to jump to it.
  **Esc** cancels a reply. Reactions gather under the message they react to (point at one to see who). Replies and
  reactions from the phone apps show the same way. A favorite's reply or reaction to one of your messages raises a
  message alert.
  - **Meshtastic** sends them as real replies and reactions, so the Meshtastic apps show them as such.
  - **MeshCore** has no replies on air: like its phone app, a reply starts with `@[Name]`. An incoming message
    starting with `@[Name]` is linked to that person's latest message in the same conversation (within a day); with
    none it shows as it came.
  - **MeshCore reactions** name the message by a short hash of its sender's time and text, as the phone apps do.
    Watch reads both forms they send (`r:1d01:00`, or the emoji and an 8-character code on the next line) and shows
    the reaction on that message, when it arrived in the last day. One whose message isn't saved shows as just the
    emoji. Watch sends its reactions in the 8-character form, which both phone apps read. A reaction to a message
    saved before this version goes as `@[Name] 👍`, because Watch didn't keep its hash then.
- Your own messages show with their delivery status: **…** sending, **✓ heard** (another node was heard passing
  a channel message on) or **✓ delivered** (a DM was acknowledged), or **✕** with the reason. On MeshCore a channel
  message shows **✓ sent** once the radio sent it, then **✓ heard 3 repeats** as copies come back from repeaters
  passing it on (point at it to see which repeaters). The status shows for messages sent while the page is open
  (MeshCore's repeat count also after a reload, from the saved route).
- **Resend (MeshCore channels):** when no repeater has been heard passing a channel message on 10 seconds after it
  went out, it shows **⚠ not heard by a repeater** and a **Resend** button. Resend sends the same words again as a new
  message (a reply stays a reply), and the first one then shows "sent again". Copies heard later still count on the
  right one: each carries the time it was sent. Direct messages don't need it: the radio retries them itself and
  they show delivered or failed.
- **Route:** point at a message and click **⤳** to see how it got here; **Show on map** animates it along the map.
  Routes are saved with each message received from now on.
  - **MeshCore channel messages** show the whole route: the sender, each repeater it passed, then you, with the
    signal it arrived with. A repeater is named by the start of its key, so one that no known repeater (or more than
    one) matches shows as `?99`. Direct messages show only the number of hops (the radio doesn't log their route).
  - **Your own MeshCore channel messages** show each copy heard back from repeaters, with the route it took.
  - **Meshtastic** messages don't carry a route: they show the number of hops, the node your radio heard them from
    (a best guess: the radio gives only the last byte of its number), the signal, and whether it came over MQTT. For
    the full route to a node, **Ping** it (a traceroute).
- **Older messages:** the page opens with the newest 100 of each channel and of direct messages. Scroll to the top (or
  click **Load older messages**) for the ones before, back to the start of the history. `GET
  /api/messages?channel=&before=&id=&limit=` (or `direct=1`) returns the same.
- **New messages:** a line marks where the ones you haven't seen start. Scrolled up, **↓ Newest** goes back down, and
  counts messages that came in meanwhile.
- **Drafts:** what you've half typed stays with the channel or person it was for; **✎** marks a tab with an unsent
  draft. Drafts last until the page is closed or reloaded.
- **Copy:** point at a message and click **⧉** to copy its text.
- **Alerts per channel:** **🔔** in the Messages header sets the open channel to **Every message** (an alert for each
  one), **Normal** (only your keywords) or **Muted** (no alerts; its unread count is grey and not in the total).
- **Mentions:** type **@** on a channel for a list of names, those who wrote there first. Arrow keys and **Enter** or
  **Tab** pick one, **Esc** closes the list. It goes as `@[Name]` on MeshCore, as the phone apps write it, and as `@Name` on
  Meshtastic. A MeshCore message that starts with one shows up as a reply to that person's latest message.
- Channel names are remembered, so the tabs keep their names while the radio is offline.
- **Search** (box in the Messages header) looks through every saved message on every channel and in direct messages,
  not just the ones on the page. It matches the text (any case, `%` and `_` are ordinary characters) or the name of
  the sender, newest first, with the match highlighted and the channel it was on. Click a result to open that
  conversation; **Esc** or an empty box returns to the live channel. `GET /api/messages/search?q=&limit=` returns the
  same (limit default 100, up to 500). Messages are kept indefinitely, so this reaches back to the start of the history.

## Favorite alerts

Star a node to get alerts about it. The server does the checking, so nothing is missed while no page is open:
alerts you missed appear in the **Alerts** list (top right) the next time you open the page, with the unread
count in the browser tab title. Click **Turn on notifications** once to also get desktop notifications while a
page is open; clicking one opens that node.

Per favorite (on its card, Info tab):

| Alert | Default | When |
|---|---|---|
| Not heard for N min | on, 60 min | No packet heard from it for that long **while your radio was connected**, so a radio outage or restart doesn't set off every favorite |
| Heard again | on | The first packet after it went quiet |
| Battery below N % | on, 20 % | Once per low episode; re-arms when the battery is 5 points above the threshold. 101 % (external power) never counts |
| Direct messages | on | A message sent to your radio (not to everyone) |

Each episode alerts once, also across restarts. Settings and alerts are stored in the history database.

**New nodes:** the **New nodes** switch in the Alerts header (on by default, remembered per radio) raises an alert
when a node your radio has never heard before shows up. It is not tied to favorites. Nodes the radio lists while it
is still connecting are not new, and neither is anything already in the saved history, so only genuinely new nodes
alert. A new node's first packet usually arrives before its name, so the alert waits up to a minute for the name and
goes out as soon as it arrives (or with just the node id if it doesn't). Click the alert to open the node.

**About the radio and the whole mesh** (⚙ in the Alerts header, remembered per radio):

| Alert | Default | When |
|---|---|---|
| Radio disconnected | on, 2 min | The link to your radio has been down that long (unplugged, out of Bluetooth range, rebooting), with the reason, and again when it is back. Disconnecting or switching radios yourself doesn't count. |
| Channel use | on, 25 % | Your own radio reports channel use above that: the mesh is busy and messages may be delayed or lost. Once per busy spell, re-armed when it drops 5 points below. |
| Keywords | none | A message from anyone contains one of your words or phrases (whole words, any case, up to 20). Muted channels are skipped; direct messages always count. A favorite's direct message raises one alert, not two. |
| Channels | Normal | Per channel: **Every message** alerts on each message there (reactions and team beacons don't count), **Normal** only on keywords, **Muted** never. The same as **🔔** in the Messages header. These are *message* alerts, so they also go to your phone if you set that up. |

## Phone alerts

Alerts can also be pushed to your phone (or anywhere else), so they reach you with no page open. Set one or more of
these before `npm start`, then run `npm run notify:test` to send a test alert and see whether it arrived.

| Service | Set | Notes |
|---|---|---|
| [ntfy](https://ntfy.sh) (easiest) | `NOTIFY_NTFY_URL=https://ntfy.sh/<topic>` | Install the ntfy app and subscribe to the same topic. Optional `NOTIFY_NTFY_TOKEN` for a protected topic or your own ntfy server. |
| Telegram | `NOTIFY_TELEGRAM_TOKEN=<bot token>` and `NOTIFY_TELEGRAM_CHAT=<chat id>` | Create a bot with Telegram's `BotFather`, send it a message, then open `https://api.telegram.org/bot<token>/getUpdates` to find your chat id. |
| Webhook | `NOTIFY_WEBHOOK_URL=https://...` | A JSON POST: `{ title, text, kind, node, num, time }`. Works with Home Assistant, Node-RED, Discord-style relays, your own script. |

    # macOS / Linux
    NOTIFY_NTFY_URL=https://ntfy.sh/mesh-7f3k9q2x npm start
    # Windows PowerShell
    $env:NOTIFY_NTFY_URL="https://ntfy.sh/mesh-7f3k9q2x"; npm start

- `NOTIFY_KINDS=message,battery` pushes only some kinds (`quiet`, `back`, `battery`, `message`, `new`, `radio`,
  `channel`, `keyword`; default all).
- At most 20 pushes a minute (`NOTIFY_MAX_PER_MINUTE`, `0` for no limit); the rest are summed up in one "more alerts"
  message, so a burst of new nodes can't flood your phone. Every alert still appears on the page.
- Pushes are best effort: a service that is down or slow (10 s) is logged and skipped, and never holds anything up.
- Privacy: alerts contain node names and the text of direct messages. Anyone who knows an ntfy.sh topic name can read
  it, so use a long random topic (as above), a protected topic, or your own ntfy server.

## Timeline and node charts

The bar along the bottom of the map replays the last 24 hours. The grey bars behind the slider show how busy each
15 minutes was.

- **Drag the slider** to see the mesh as it was at that time: the 100 packets before it in the Traffic list and the
  links heard in the 30 minutes before it. Live packets keep being saved but are not shown until you go back.
- **▶ Play** replays from the slider position (from Live, it replays the whole day) at 10×, 60× or 600×
  (a day takes about 2½ minutes at 600×), with the usual packet animations. It returns to Live at the end.
- **Live** jumps back to now.
- Node positions and neighbor links shown during replay are the current ones; only traffic is historical.

Click a node and open the **History (24 h)** tab on its card for small charts of battery, voltage, signal to your
radio (hourly average of packets heard directly), channel use and packets heard per hour. Hover a chart for exact
values and times.

Nodes with weather or air sensors (the Environment telemetry module) also get **Temperature**, **Humidity**,
**Pressure** and **Gas** (resistance) charts. They only appear for a node that has reported that reading, so most
nodes look the same as before. Temperatures are in °F for a US browser and °C elsewhere. Readings are stored in the
history database and kept as long as the other telemetry (7 days by default); impossible values from a faulty sensor
are dropped.

API: `GET /api/packets?from=&to=&limit=`, `GET /api/histogram?from=&to=&bucket=`,
`GET /api/nodes/<num>/history?hours=` (times in ms; default the last 24 h; includes the node's `environment` sensor readings).

## Link colors

Click **Legend** at the top of the map legend to fold it away (and again to bring it back); the page remembers it.

The legend's **color links by** switch picks how link lines are colored (your choice is remembered):

- **packet type** (default): the color of the last packet type heard on the link.
- **signal**: link quality from SNR, using the best of the last 10 readings: **good** ≥ −7 dB, **fair** ≥ −15 dB,
  **poor** below that, grey when there is no reading. LoRa still decodes well below 0 dB (to about −20 dB on
  LongFast), which is why the cut-offs are negative. Neighbor lines use the better of their two directions.

Hover any link for its signal (best and last), how many packets used it, when it was last heard, and its source.

## Node colors and crowded nodes

Two more switches in the map legend change how nodes show on the map. The page remembers both.

- **color nodes by**: what color each node's badge on the map is. A key under the switch shows what each color means.
  - **name** (default): each node keeps its own color, the same as in the node list.
  - **hops away**: green for direct, then yellow-green, yellow, orange and red for 1, 2, 3 and 4 or more hops. Grey
    means the hop count isn't known yet.
  - **last heard**: green under 1 hour, then under 6 hours, under a day, under 7 days, and red for older. Grey means
    never heard. The colors move on as time passes.

  Your own radio keeps its usual look. The node list keeps each node's own color either way.
- **group crowded nodes** (off by default): nodes too close together to tell apart become one bubble with how many
  there are. Hover it for their names, and click it to zoom in until they separate. From zoom level 15 on, every node
  shows on its own. Your own radio, the selected node and any teammate with an SOS always show on their own.

## Packets on the map

With **animate** on in the legend, each packet your radio hears moves across the map as a dot, in its packet type's
color. It starts at the sender and pulses at each repeater that passed it on, then at your radio.

- **MeshCore**: a flooded packet lists every repeater it passed, so the dot follows the whole route: sender, each
  repeater in turn, then you. When the same packet arrives again through other repeaters, each copy draws its own
  route. A dashed leg skips a repeater that can't be placed: one with no position, or one whose short key matches more
  than one node. A sender the packet doesn't name (channel messages from someone not in your contacts) isn't drawn, so
  the route starts at the first repeater.
- **Meshtastic**: a packet only names the last relay, and only by the last byte of its number, so the dot goes
  sender → that relay (dashed: a best guess) → you.

Only the last leg, into your radio, is added to the **links** lines. The legs before it were heard by the repeaters,
not by your radio. Routes are kept in the history, so the timeline's playback draws them too.

## Neighbor links

Nodes with the **Neighbor Info** module enabled broadcast who they hear directly, with signal strength. These show
as purple lines between nodes anywhere in the mesh, not just links to your radio:

- Solid line: both nodes report each other. Dotted: only one side reported it. Lines fade as reports age (48 h max).
- Hover a line for the signal in each direction and how old the report is. The node card lists who a node hears
  and who hears it.
- The legend shows how many nodes are reporting; click it to hide the layer.
- Reports also sharpen packet paths: a one-hop sender → relay leg turns solid when the two are neighbors, and when
  several nodes share a relay's last ID byte, a neighbor of the sender is preferred.

If the count stays at 0, no node in range is sending reports. It is enabled per node in the Meshtastic app under
Module config → Neighbor Info.

## History

Everything the app hears is saved to `data/mesh.db` (SQLite, built into Node; nothing to install), so a restart
keeps your nodes, favorites, messages, recent traffic, heard links and last ping results. A newly opened page shows
the last 200 packets (faded, with times), the last 100 messages and links heard in the last 30 minutes.

- Packets and telemetry are kept for 7 days and pruned hourly; nodes, messages, links and pings are kept
  (until a node is cleared as stale, see [Refreshing nodes](#refreshing-nodes)).
- `RETENTION_DAYS=30 npm start -- ...` keeps packets longer; `DB_PATH=/path/to/mesh.db` stores the file elsewhere.
- To start fresh, stop the server and delete the `data/` folder.
- `GET /api/status` includes row counts.

**Downloads** (the **download** row at the bottom of the map legend), for the radio in use:

| Link | What | Opens in |
|---|---|---|
| nodes | Every node: id, names, position, last heard, battery, voltage, signal, hops, favorite | Excel, Google Sheets, LibreOffice |
| GPX | Node positions as waypoints | Google Earth, OsmAnd, Gaia GPS, QGIS |
| messages | Every saved message: time, from, to, channel, direct or not, text | spreadsheets |
| packets | Every packet in the kept history (`RETENTION_DAYS`) | spreadsheets |
| backup | A consistent copy of this radio's whole history file, safe to take while it runs | Meshtastic Watch (`DB_PATH`), any SQLite tool |

Files are named after the radio and the day (`meshtastic-watch-7574036c-nodes-2026-11-30.csv`); times are UTC. Text
that a spreadsheet would run as a formula (a node named `=...`) is kept as plain text. To restore a backup, stop the
server and copy it over `data/radios/<node id>.db`, or point `DB_PATH` at it. The same files are at
`GET /api/export/nodes.csv`, `nodes.gpx`, `messages.csv`, `packets.csv` and `history.db`.

## Development workflow

Branches: `development` → `staging` → `main`

1. Work on `development` (or a feature branch off it, merged into `development` by PR).
2. When ready for a release candidate, open a PR **development → staging** and test the staging build.
3. When staging is good, open a PR **staging → main** to release.

Build checks (`npm run check`) type-check the server and tests, syntax-check the page scripts, bundle the server,
and run the unit tests.
They run automatically:
- **Before every `git push`** (pre-push hook in `.githooks/`, enabled by `npm install`). A failing check blocks the push.
- **On GitHub** for every push and PR to `development`, `staging` and `main` (GitHub Actions, `.github/workflows/ci.yml`).

## Tests

    npm test             # run all tests once
    npm run test:watch   # re-run on every save

- `tests/device.test.ts`: reconnect backoff, and `RadioLink` against a **fake Meshtastic node** over real TCP
  (`tests/helpers/fake-node.ts`): connect, drop and reconnect, unreachable radio, a radio that never finishes setup, stop.
- `tests/state.test.ts`: protobuf/favorite encoding, packet decoding, pings (route, cooldown, timeout, errors,
  disconnect) and favorites, using a fake device.
- `tests/radios.test.ts`: switching between two fake radios with separate histories, recent list, connection parsing,
  legacy migration, damaged history file.
- `tests/alerts.test.ts`: favorite alert rules with a fake clock (listening-only silence, hysteresis, restarts).
- `tests/notify.test.ts`: phone alerts against a local stand-in for ntfy, Telegram and a webhook: what each receives,
  kinds, the per-minute cap, failures and settings.
- `tests/db.test.ts`: history storage (save/load, retention, links, pings) and what survives a restart.
- `tests/export.test.ts`: downloads: CSV quoting and formula safety, GPX, file names, and that a backup opens as a full history.
- `tests/mesh-paths.test.ts`: how the map infers packet paths and uses neighbor reports (`public/mesh-paths.js`, shared with the page).
- `tests/page.test.ts`: the map page in a simulated browser (jsdom): boots without errors, renders history and
  live messages, node card, link colors by signal, radio down, page reconnect, timeline scrub/replay/Live, node charts.
- `tests/web.test.ts`: the history HTTP API (ranges, limits, bucketing, validation).
- `tests/access.test.ts`: localhost-only by default, forged Host names and WebSockets from other sites refused, access token
  sign-in (cookie and Bearer), wrong tokens and the sign-in wait, opening to the network.
- `tests/integration.test.ts`: fake node over TCP → Meshtastic library → app state → database, including a real encoded neighbor report.

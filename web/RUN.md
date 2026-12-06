# CumHen Web Host — 14.04

Static host plus a tiny log sink. The console only needs to reach this PC over
the LAN.

## Run

1. PC and PS4 on the **same network**.
2. Double-click **`serve.bat`** (runs `python serve.py`, port 8000).
3. Get the PC's LAN IP: `ipconfig` → IPv4 (e.g. `192.168.1.42`).
4. On the PS4: **Browser → http://192.168.1.42:8000/cumhen/**

Allow Python through the Windows Firewall when prompted, or the console cannot
reach port 8000.

## Lanes

CumHen ships two 14.04 kernel stages. The page opens the first; the landing
page has a link to the second.

| Lane | Bug | Entry |
|---|---|---|
| **dce** (primary) | `/dev/dce` AIO UAF, 126-socket reclaim, 24 attempts | `/cumhen/dce/` |
| **kqueue** (alternate) | kqueue + IPV6 header reclaim, kernel-base leak | `/cumhen/run.html?afterglow=run…` |

## Logs

The terminal text is POSTed to the host every 1.5 s and written to
`web/logs/console-<timestamp>.txt`. If the PS4 cannot download the log itself,
read it from that folder.

## Payload features

The landing page exposes the GoldHEN feature set as toggles:

- servers: FTP `:2121`, BinLoader `:9090`, kernel log
- plugins and patches: `.prx` loader, game patches/cheats, 60 FPS unlock
- system: debug menu, rest mode, Remote Play, update blocker

They are stored on the host as `web/config.json` (`GET/POST /config`) and can be
exported as a GoldHEN-style file at `/config.ini`, to be copied to
`/data/GoldHEN/` after the chain runs.


## Layout

```
cumhen/
  index.html      firmware gate + device readout
  app.js          detection, lane selection
  dce/            primary lane: engine + CumHen terminal
  engine/         kqueue lane engine
  run.html        kqueue lane terminal
  logship.js      mirrors terminal text to the host
```

## If it fails

- `exploit failed — retry`: close the browser fully, reopen, go again.
- Nothing for ~45 s: cold-start the browser.
- Full freeze: hold power until off, boot, retry.
- Offsets are verified against `kernel-14.04.bin`
  (sha256 `02a24fef…`), the same image the chain's tables were measured on.

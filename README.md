# HA Home Card

A Home Assistant dashboard card for the HP LaserJet MFP M234sdw and two NETGEAR switches. The card uses the device and entities created by the integration for your hardware.

![Home Assistant dashboard with HP LaserJet M234sdw, NETGEAR GS108Tv3, and NETGEAR MS108EUP cards](docs/images/ha-home-card-dashboard.webp)

## Required integrations

| Device | Install and configure first |
|---|---|
| HP LaserJet MFP M234sdw (6GX01A) | [HP Printers by aljopro](https://github.com/aljopro/ha-hp-printers), domain `hp_printers` |
| NETGEAR MS108EUP | [NETGEAR MS108EUP; GS108Tv3](https://github.com/4hot/ha-netgear-ms108eup) |
| NETGEAR GS108Tv3 | [NETGEAR MS108EUP; GS108Tv3](https://github.com/4hot/ha-netgear-ms108eup) |

Choose the integration for the device you want on your dashboard. Add the device in **Settings → Devices & services** and check that its entities have values.

## Install with HACS

1. In HACS, open **⋮ → Custom repositories**.
2. Enter `https://github.com/4hot/ha-home-card` and choose **Dashboard**.
3. Download **HA Home Card** and reload your Home Assistant dashboard. If you manage resources in YAML, add `/hacsfiles/ha-home-card/ha-home-card.js` as a JavaScript module.

[Open HA Home Card in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=4hot&repository=ha-home-card&category=plugin)

## Install manually

1. Download [ha-home-card.js](https://github.com/4hot/ha-home-card/releases/latest/download/ha-home-card.js) and copy it to `/config/www/ha-home-card.js`. If you create the `www` folder, restart Home Assistant once.
2. In **Settings → Dashboards → ⋮ → Resources**, add `/local/ha-home-card.js?v=0.1.8` as a **JavaScript module**. Enable **Advanced mode** in your Home Assistant profile if the Resources menu is hidden.
3. Reload the dashboard. For a manual update, replace the file and update the version in the resource URL to refresh the browser cache.

`www` sits next to `configuration.yaml`. Home Assistant serves files there at `/local/`.

## Add the card

1. Edit a dashboard and select **Add card → HA Home Card**.
2. Select your printer or switch in the device picker. Add one card for each device you want to display.
3. Choose which tiles and details to show. The HP card includes a vertical black toner gauge and a details panel. The NETGEAR card exposes port details and shows PoE information for the MS108EUP.

For the manual card editor, use the device ID from the device page URL:

```yaml
type: custom:ha-home-card
device_id: YOUR_DEVICE_ID
```

The `transparent` and `hide_tile_background` options control the card and tile backgrounds. For HP, assign an optional sensor that reports 0–100 percent in the toner selector or `entities.toner`. For NETGEAR, use `show_uptime` to show the uptime tile.

If you used the earlier standalone HP or NETGEAR cards, remove their old dashboard resources before loading this bundle. The saved card types `custom:hp-laserjet-mfp-card`, `custom:netgear-switch-card`, `custom:netgear-ms108eup-card` and `custom:netgear-gs108tv3-card` are supported by this bundle.

## Build and test

```sh
node scripts/build.cjs
node scripts/build.cjs --check
npm test
```

The NETGEAR card is adapted from [Appliance Electroménager Cards](https://github.com/skyrotter/ha-appliance-electromenager-cards). Its original [MIT notice](cards/netgear/LICENSE) is included in the JavaScript bundle.

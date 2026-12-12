/**
 * dsh-wallpaper-themes — browser half.
 *
 * What it does
 * ------------
 * 1. Paints a full-window wallpaper layer on `body::before` (the artwork) and
 *    `body::after` (the animated atmosphere / character effects). Both sit at a
 *    negative z-index, i.e. behind every surface the shell paints, so they cost
 *    nothing to the layout and never intercept a pointer.
 * 2. Stacks one `theme.overrideTokens()` layer that turns the shell surfaces
 *    (`--dsw-alias-bg-base`, `--dsw-specific-sidebar-fill`, panel layers, the
 *    composer and code blocks) into translucent glass, so the wallpaper reads
 *    through the UI instead of being hidden by an opaque base background. Only
 *    surface colours are overridden: accent, label, border and hover tokens stay
 *    with the host theme, so buttons, switches and focus rings keep their own
 *    palette. Each surface alpha is a CSS variable driven by the strength slider.
 * 3. Registers one picker row in Settings → General (the `settings.general.item`
 *    slot): animated wallpapers, dominant-colour wallpapers, and three original
 *    characters with a still and an animated variant each.
 *
 * Artwork is authored here as CSS gradients and inline SVG data URIs: no network
 * request, no bundled raster asset, and every wallpaper is original.
 *
 * Selection is remembered in a cookie (host-scoped, so it survives the random
 * web port of a fresh `dsh web` launch) and applied immediately.
 */
window.__ModuleLoader__.load({
  id: 'dsh-wallpaper-themes',
  factory(require) {
    var React = require('react')
    var h = React.createElement

    var PACKAGE = 'dsh-wallpaper-themes'
    /** Root attribute selecting the active wallpaper's CSS block. */
    var ATTRIBUTE = 'data-dshwp'
    /** Override-layer identity (one layer per source). */
    var SOURCE = 'dsh-wallpaper-themes'
    /** Cookie key for the remembered selection. */
    var COOKIE = 'dsh-wallpaper-themes'
    /** Runtime dictionary namespace (also the slot's `locale` seat). */
    var LOCALE_NS = 'settings.wallpaperThemes'

    var DEFAULT_STATE = { enabled: true, id: 'live-aurora', strength: 62, color: '#1b2a4a', motion: 'light', previousId: null }

    /**
     * Optional visibility filter: wallpapers listed here stay defined but are not
     * offered, cannot be selected, and contribute no CSS. Both lists are empty now
     * that the retired set was deleted outright.
     */
    var HIDDEN_GROUPS = []
    var HIDDEN_IDS = []

    /** DOM id shared by the sidebar button (`aria-controls`) and its popover. */
    var POPOVER_ID = 'dshwp-wallpaper-popover'
    /** DOM id shared by the corner palette trigger and its panel. */
    var PALETTE_PANEL_ID = 'dshwp-colour-palette'

    /** Host route prefix serving imported wallpapers (see index.js). */
    var API_BASE = '/api/wallpaper-themes'
    /** Selection id prefix for imported wallpapers: `custom:<file-stem>`. */
    var CUSTOM_PREFIX = 'custom:'
    /** Imported wallpapers have no palette of their own: neutral glass + grey accent. */
    var CUSTOM_STYLE = {
      glass: { light: [246, 247, 250], dark: [10, 12, 18] },
      accent: { light: '#4a5568', dark: '#c8d2dc' },
    }
    /** Quick palette offered next to the colour picker. */
    var PRESET_COLORS = ['#0b1e33', '#1b1230', '#0b211a', '#2a1208', '#f3f0e9', '#141416', '#ffd1dc', '#c8f7dc']

    //#region helpers

    /** Build a CSS `url()` for an inline SVG document. */
    function svgUrl(svg) {
      return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
    }

    /** CSS `url()` of one bundled wallpaper asset served by the host half. */
    function assetUrl(name) {
      return 'url("' + API_BASE + '/assets/' + name + '")'
    }

    /** Star dots for the inline posters. */
    function dots(list) {
      var out = ''
      for (var i = 0; i < list.length; i += 1) {
        var star = list[i]
        out += '<circle cx="' + star[0] + '" cy="' + star[1] + '" r="' + star[2] + '" opacity="' + star[3] + '"/>'
      }
      return out
    }



    //#endregion helpers

    //#region artwork / inline SVG posters

    /** Animated wallpapers: sparse star field over a silhouette horizon. */
    var AURORA_TERRAIN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">'
      + '<g fill="#bfe9ff">'
      + dots([[110, 120, 1.8, 0.7], [240, 208, 1.4, 0.4], [352, 84, 1.6, 0.55], [466, 268, 1.2, 0.3],
        [560, 148, 1.8, 0.5], [684, 64, 1.3, 0.38], [760, 240, 1.5, 0.44], [912, 120, 2, 0.55],
        [1040, 74, 1.4, 0.34], [1158, 196, 1.7, 0.48], [1290, 96, 1.3, 0.4], [1410, 240, 1.9, 0.5],
        [1508, 132, 1.5, 0.45], [640, 372, 1.2, 0.26], [1206, 396, 1.4, 0.3]])
      + '</g>'
      + '<path d="M0 618 L172 548 L330 606 L512 512 L700 598 L884 528 L1082 612 L1290 552 L1600 634 L1600 900 L0 900 Z" fill="#071523" opacity="0.92"/>'
      + '<path d="M0 726 L232 652 L418 716 L636 646 L858 726 L1076 656 L1318 736 L1600 686 L1600 900 L0 900 Z" fill="#050b15"/>'
      + '</svg>'

    /** Animated wallpapers: a richer star field for the deep-space selection. */
    var STARFIELD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">'
      + '<g fill="#e6f0ff">'
      + dots([[86, 96, 2.2, 0.85], [168, 292, 1.4, 0.4], [262, 154, 1.8, 0.6], [338, 388, 1.2, 0.3],
        [424, 108, 2.6, 0.9], [512, 246, 1.5, 0.5], [598, 84, 1.3, 0.42], [672, 330, 1.8, 0.48],
        [764, 188, 2.1, 0.7], [846, 62, 1.4, 0.36], [928, 272, 1.6, 0.5], [1014, 132, 2.4, 0.8],
        [1106, 356, 1.3, 0.3], [1188, 92, 1.7, 0.55], [1268, 236, 2, 0.62], [1352, 148, 1.4, 0.4],
        [1442, 314, 1.8, 0.5], [1528, 88, 1.5, 0.44], [202, 452, 1.3, 0.28], [610, 462, 1.6, 0.36],
        [980, 448, 1.2, 0.26], [1420, 470, 1.5, 0.32], [140, 560, 1.4, 0.22], [1180, 552, 1.7, 0.3]])
      + '</g>'
      + '</svg>'

    /** Animated wallpapers: soft bokeh for the drifting-dust layer. */
    var BOKEH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">'
      + '<g fill="#cfe3ff">'
      + '<circle cx="180" cy="220" r="22" opacity="0.12"/><circle cx="420" cy="540" r="14" opacity="0.16"/>'
      + '<circle cx="640" cy="280" r="30" opacity="0.09"/><circle cx="880" cy="640" r="18" opacity="0.14"/>'
      + '<circle cx="1120" cy="340" r="26" opacity="0.11"/><circle cx="1320" cy="600" r="12" opacity="0.18"/>'
      + '<circle cx="1460" cy="260" r="20" opacity="0.13"/><circle cx="300" cy="720" r="16" opacity="0.1"/>'
      + '<circle cx="760" cy="140" r="10" opacity="0.2"/><circle cx="1010" cy="700" r="24" opacity="0.08"/>'
      + '<circle cx="1220" cy="120" r="14" opacity="0.16"/><circle cx="540" cy="820" r="20" opacity="0.07"/>'
      + '<circle cx="1540" cy="480" r="9" opacity="0.22"/>'
      + '</g>'
      + '</svg>'

    /** Animated wallpapers: a night skyline with a few lit windows. */
    var CITYLINE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">'
      + '<path d="M0 760 L0 642 L92 642 L92 598 L148 598 L148 660 L228 660 L228 558 L298 558 L298 700 L378 700 L378 618 L468 618 L468 712 L556 712 L556 576 L638 576 L638 730 L736 730 L736 598 L828 598 L828 702 L918 702 L918 538 L998 538 L998 690 L1098 690 L1098 618 L1188 618 L1188 722 L1288 722 L1288 558 L1378 558 L1378 700 L1468 700 L1468 640 L1600 640 L1600 900 L0 900 Z" fill="#0a0518"/>'
      + '<g fill="#ff7ad0" opacity="0.72">'
      + '<rect x="112" y="618" width="10" height="14"/><rect x="240" y="584" width="9" height="13"/>'
      + '<rect x="316" y="600" width="8" height="12"/><rect x="392" y="648" width="10" height="14"/>'
      + '<rect x="486" y="640" width="9" height="13"/><rect x="664" y="612" width="10" height="14"/>'
      + '<rect x="1310" y="596" width="9" height="13"/><rect x="1394" y="632" width="10" height="14"/>'
      + '</g>'
      + '<g fill="#6fe2ff" opacity="0.68">'
      + '<rect x="156" y="626" width="9" height="13"/><rect x="268" y="626" width="10" height="14"/>'
      + '<rect x="436" y="664" width="9" height="13"/><rect x="592" y="662" width="10" height="14"/>'
      + '<rect x="766" y="630" width="9" height="13"/><rect x="944" y="586" width="10" height="14"/>'
      + '<rect x="1026" y="642" width="9" height="13"/><rect x="1220" y="662" width="10" height="14"/>'
      + '</g>'
      + '<rect x="0" y="760" width="1600" height="140" fill="#05030c"/>'
      + '</svg>'




    //#region cute artwork















    /** Cute: drifting sakura petals. */
    var PETALS = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">'
      + '<g fill="#ffb3cc">'
      + '<ellipse cx="180" cy="220" rx="14" ry="6" opacity="0.7" transform="rotate(-24 180 220)"/>'
      + '<ellipse cx="430" cy="520" rx="11" ry="5" opacity="0.55" transform="rotate(16 430 520)"/>'
      + '<ellipse cx="720" cy="180" rx="13" ry="6" opacity="0.6" transform="rotate(-12 720 180)"/>'
      + '<ellipse cx="980" cy="620" rx="10" ry="4.6" opacity="0.5" transform="rotate(28 980 620)"/>'
      + '<ellipse cx="1240" cy="300" rx="12" ry="5.4" opacity="0.58" transform="rotate(-18 1240 300)"/>'
      + '</g>'
      + '<g fill="#ffd0e0">'
      + '<ellipse cx="300" cy="700" rx="15" ry="6.4" opacity="0.5" transform="rotate(22 300 700)"/>'
      + '<ellipse cx="600" cy="360" rx="9" ry="4" opacity="0.45" transform="rotate(-30 600 360)"/>'
      + '<ellipse cx="880" cy="120" rx="12" ry="5" opacity="0.5" transform="rotate(10 880 120)"/>'
      + '<ellipse cx="1120" cy="480" rx="11" ry="4.8" opacity="0.48" transform="rotate(-22 1120 480)"/>'
      + '<ellipse cx="1440" cy="200" rx="13" ry="5.6" opacity="0.52" transform="rotate(18 1440 200)"/>'
      + '</g>'
      + '</svg>'





    //#endregion cute artwork

    //#region themed artwork

    /** Themed: a wine bottle standing on the counter. */
    function wineBottle(x, y, s) {
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">'
        + '<rect x="-46" y="-300" width="92" height="300" rx="20" fill="#33452f"/>'
        + '<rect x="-17" y="-382" width="34" height="96" rx="12" fill="#33452f"/>'
        + '<rect x="-22" y="-398" width="44" height="24" rx="8" fill="#c9873f"/>'
        + '<rect x="-34" y="-212" width="68" height="120" rx="10" fill="#f6e7c8" opacity="0.92"/>'
        + '<rect x="-24" y="-190" width="48" height="7" rx="3.5" fill="#b4763a" opacity="0.8"/>'
        + '<rect x="-30" y="-170" width="60" height="5" rx="2.5" fill="#b4763a" opacity="0.6"/>'
        + '<rect x="-26" y="-152" width="52" height="5" rx="2.5" fill="#b4763a" opacity="0.45"/>'
        + '</g>'
    }

    /** Themed: one wine glass with amber wine; `tilt` leans it into the toast. */
    function wineGlass(x, y, s, tilt) {
      return '<g transform="translate(' + x + ' ' + y + ') rotate(' + tilt + ') scale(' + s + ')">'
        + '<path d="M-46 0 C -44 -60, -24 -104, 0 -112 C 24 -104, 44 -60, 46 0 Z" fill="#ffffff" opacity="0.16"/>'
        + '<path d="M-46 0 C -44 -60, -24 -104, 0 -112 C 24 -104, 44 -60, 46 0 Z" fill="none" stroke="#ffffff" stroke-opacity="0.8" stroke-width="3"/>'
        + '<path d="M-38 -8 C -36 -54, -20 -86, 0 -94 C 20 -86, 36 -54, 38 -8 Z" fill="#e8a24b" opacity="0.9"/>'
        + '<path d="M-30 -20 C -28 -50, -16 -74, -4 -82" fill="none" stroke="#ffd9a0" stroke-opacity="0.6" stroke-width="4" stroke-linecap="round"/>'
        + '<path d="M0 0 L0 108" stroke="#ffffff" stroke-opacity="0.65" stroke-width="6" stroke-linecap="round"/>'
        + '<ellipse cx="0" cy="116" rx="40" ry="9" fill="#ffffff" opacity="0.22"/>'
        + '<path d="M-40 116 Q 0 128 40 116" fill="none" stroke="#ffffff" stroke-opacity="0.65" stroke-width="6" stroke-linecap="round"/>'
        + '</g>'
    }


    //#endregion themed artwork

    //#endregion artwork

    //#region catalog

    /**
     * One wallpaper entry.
     *  - `art`: `body::before` declarations for the light palette (and the only art).
     *  - `artDark`: `body::before` declarations while the dark palette is active;
     *    used by the flat colours so their dark variant is a deep tint of the same hue.
     *  - `fx`: `body::after` declarations; animated atmosphere over the art.
     *  - `thumb`: the picker preview (a small CSS/SVG background).
     *  - `glass`: the RGB tint the translucent surfaces take.
     *  - `accent`: the wallpaper's two-pole colour signature, drawn as the dot
     *    beside the current-wallpaper thumbnail (never used as a host token).
     */
    var CATALOG = [
      {
        id: 'live-aurora',
        group: 'dynamic',
        live: true,
        tag: 'tag.live',
        thumb: 'radial-gradient(90% 60% at 50% 0%, rgba(94, 231, 208, 0.35), rgba(4, 8, 16, 0) 70%), linear-gradient(180deg, #050b16, #0a2231 70%, #061019)',
        art: 'background-image: ' + svgUrl(AURORA_TERRAIN) + ', radial-gradient(90% 55% at 50% 0%, rgba(70, 214, 190, 0.22), rgba(10, 24, 38, 0) 70%), linear-gradient(180deg, #03060d 0%, #071322 46%, #0a2130 100%);'
          + ' animation: dshwp-zoom 14s ease-in-out infinite alternate;',
        fx: 'background-image: linear-gradient(101deg, rgba(94, 231, 208, 0) 6%, rgba(94, 231, 208, 0.2) 18%, rgba(94, 231, 208, 0) 31%), linear-gradient(96deg, rgba(126, 168, 255, 0) 44%, rgba(126, 168, 255, 0.16) 57%, rgba(126, 168, 255, 0) 72%), radial-gradient(55% 38% at 72% 18%, rgba(94, 231, 208, 0.14), rgba(94, 231, 208, 0) 72%);'
          + ' background-size: 190% 100%, 170% 100%, cover;'
          + ' animation: dshwp-sway 6s ease-in-out infinite alternate, dshwp-breathe 4s ease-in-out infinite alternate;',
        glass: { light: [244, 249, 252], dark: [6, 14, 22] },
        accent: { light: '#0f6f63', dark: '#63e8d2' },
      },
      {
        id: 'live-starfall',
        group: 'dynamic',
        live: true,
        tag: 'tag.live',
        thumb: 'radial-gradient(70% 60% at 25% 25%, rgba(110, 130, 255, 0.4), rgba(6, 6, 16, 0) 70%), radial-gradient(60% 50% at 80% 70%, rgba(190, 100, 255, 0.32), rgba(6, 6, 16, 0) 70%), linear-gradient(180deg, #05060f, #0b0a1d 60%, #06060f)',
        art: 'background-image: ' + svgUrl(STARFIELD) + ', radial-gradient(70% 55% at 18% 22%, rgba(96, 120, 255, 0.24), rgba(10, 12, 30, 0) 70%), radial-gradient(60% 50% at 82% 68%, rgba(180, 96, 255, 0.2), rgba(10, 12, 30, 0) 72%), radial-gradient(90% 70% at 50% 112%, rgba(40, 220, 220, 0.14), rgba(10, 12, 30, 0) 70%), linear-gradient(180deg, #04050c 0%, #0a0a1c 55%, #06060f 100%);'
          + ' animation: dshwp-zoom 16s ease-in-out infinite alternate;',
        fx: 'background-image: ' + svgUrl(BOKEH) + ', radial-gradient(40% 30% at 60% 40%, rgba(120, 160, 255, 0.12), rgba(0, 0, 0, 0) 70%);'
          + ' animation: dshwp-rise 8s ease-in-out infinite alternate, dshwp-twinkle 2.5s ease-in-out infinite alternate;',
        glass: { light: [246, 246, 255], dark: [7, 8, 18] },
        accent: { light: '#4a4fa8', dark: '#b4a4ff' },
      },
      {
        id: 'live-tide',
        group: 'dynamic',
        live: true,
        tag: 'tag.live',
        thumb: 'radial-gradient(circle 15px at 66% 26%, #eaf9ff, rgba(160, 220, 255, 0.35) 16px, rgba(4, 12, 20, 0) 46px), linear-gradient(180deg, #040b14, #072033 60%, #03101a)',
        art: 'background-image: radial-gradient(circle 130px at 68% 24%, #f7feff 0 40px, rgba(190, 236, 255, 0.34) 42px, rgba(190, 236, 255, 0) 130px), radial-gradient(52% 40% at 68% 24%, rgba(150, 214, 255, 0.2), rgba(150, 214, 255, 0) 70%), linear-gradient(180deg, #030a12 0%, #06182a 58%, #03101a 100%);'
          + ' animation: dshwp-zoom-soft 16s ease-in-out infinite alternate;',
        fx: 'background-image: repeating-linear-gradient(180deg, rgba(160, 225, 255, 0.09) 0 1px, rgba(160, 225, 255, 0) 1px 16px), radial-gradient(46% 28% at 68% 44%, rgba(130, 205, 255, 0.18), rgba(130, 205, 255, 0) 70%);'
          + ' animation: dshwp-rise 5s ease-in-out infinite alternate, dshwp-breathe 3.5s ease-in-out infinite alternate;',
        glass: { light: [240, 248, 252], dark: [4, 12, 20] },
        accent: { light: '#1c6a8f', dark: '#8fd8ff' },
      },
      {
        id: 'live-neon',
        group: 'dynamic',
        live: true,
        tag: 'tag.live',
        thumb: 'linear-gradient(180deg, rgba(255, 90, 190, 0.25), rgba(10, 5, 22, 0) 45%), radial-gradient(60% 40% at 30% 80%, rgba(255, 80, 180, 0.35), rgba(8, 4, 16, 0) 70%), linear-gradient(180deg, #0a0518, #1c0f30)',
        art: 'background-image: ' + svgUrl(CITYLINE) + ', radial-gradient(60% 40% at 30% 78%, rgba(255, 80, 180, 0.2), rgba(10, 5, 24, 0) 70%), radial-gradient(50% 35% at 76% 70%, rgba(80, 220, 255, 0.16), rgba(10, 5, 24, 0) 70%), linear-gradient(180deg, #08040f 0%, #140a26 45%, #1b0e2c 72%, #08040f 100%);'
          + ' animation: dshwp-zoom 12s ease-in-out infinite alternate;',
        fx: 'background-image: linear-gradient(100deg, rgba(255, 90, 190, 0) 26%, rgba(255, 90, 190, 0.18) 40%, rgba(255, 90, 190, 0) 54%), linear-gradient(80deg, rgba(90, 220, 255, 0) 52%, rgba(90, 220, 255, 0.15) 66%, rgba(90, 220, 255, 0) 80%);'
          + ' background-size: 180% 100%, 160% 100%;'
          + ' animation: dshwp-sway 5s ease-in-out infinite alternate, dshwp-pulse 2.4s ease-in-out infinite alternate;',
        glass: { light: [248, 243, 252], dark: [10, 5, 20] },
        accent: { light: '#a3237a', dark: '#ff8ad4' },
      },

      // ── cute & animated ────────────────────────────────────────────────────

      {
        id: 'live-cute-kitten',
        group: 'static',
        live: false,
        tag: 'tag.still',
        thumb: assetUrl('cute-kitten.jpg') + ', linear-gradient(180deg, #f3f4f6, #d9dde3)',
        thumbPos: '50% 42%',
        art: 'background-image: ' + assetUrl('cute-kitten.jpg') + ', linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(120, 130, 150, 0.2)); background-position: 50% 42%, center; background-size: cover, cover;',
        artDark: 'background-image: ' + assetUrl('cute-kitten.jpg') + ', linear-gradient(180deg, rgba(8, 10, 16, 0.08), rgba(8, 10, 16, 0.4)); background-position: 50% 42%, center; background-size: cover, cover;',
        fx: '',
        glass: { light: [248, 249, 251], dark: [18, 20, 24] },
        accent: { light: '#6f7480', dark: '#c9ccd4' },
      },      {
        id: 'live-cute-sleepy',
        group: 'static',
        live: false,
        tag: 'tag.still',
        thumb: assetUrl('cute-sleepy-kitten.jpg') + ', linear-gradient(180deg, #f7f2ec, #d7c7b8)',
        thumbPos: '56% 44%',
        art: 'background-image: ' + assetUrl('cute-sleepy-kitten.jpg') + ', linear-gradient(180deg, rgba(255, 248, 240, 0.04), rgba(90, 70, 60, 0.22)); background-position: 56% 44%, center; background-size: cover, cover;',
        artDark: 'background-image: ' + assetUrl('cute-sleepy-kitten.jpg') + ', linear-gradient(180deg, rgba(8, 8, 12, 0.10), rgba(8, 8, 12, 0.46)); background-position: 56% 44%, center; background-size: cover, cover;',
        fx: '',
        glass: { light: [252, 246, 240], dark: [28, 20, 18] },
        accent: { light: '#8a5a3f', dark: '#f0b992' },
      },      {
        id: 'live-cute-clouds',
        group: 'static',
        live: false,
        tag: 'tag.still',
        thumb: assetUrl('cute-pastel-clouds.jpg') + ', linear-gradient(180deg, #dfe9ff, #f5dcf2)',
        art: 'background-image: ' + assetUrl('cute-pastel-clouds.jpg') + ', linear-gradient(180deg, rgba(255, 255, 255, 0.04), rgba(180, 170, 230, 0.16)); background-position: center, center; background-size: cover, cover;',
        artDark: 'background-image: ' + assetUrl('cute-pastel-clouds.jpg') + ', linear-gradient(180deg, rgba(10, 10, 20, 0.10), rgba(10, 10, 20, 0.42)); background-position: center, center; background-size: cover, cover;',
        fx: '',
        glass: { light: [247, 246, 255], dark: [20, 19, 40] },
        accent: { light: '#8a86c9', dark: '#c9c4ff' },
      },      {
        id: 'live-cute-blossom',
        group: 'static',
        live: false,
        tag: 'tag.still',
        thumb: assetUrl('cute-cherry-blossoms.jpg') + ', linear-gradient(180deg, #d8ebff, #ffd6e8)',
        thumbPos: '50% 34%',
        art: 'background-image: ' + assetUrl('cute-cherry-blossoms.jpg') + ', linear-gradient(180deg, rgba(255, 255, 255, 0.04), rgba(255, 190, 215, 0.14)); background-position: 50% 34%, center; background-size: cover, cover;',
        artDark: 'background-image: ' + assetUrl('cute-cherry-blossoms.jpg') + ', linear-gradient(180deg, rgba(8, 8, 14, 0.10), rgba(8, 8, 14, 0.44)); background-position: 50% 34%, center; background-size: cover, cover;',
        fx: '',
        glass: { light: [255, 247, 250], dark: [40, 20, 30] },
        accent: { light: '#c95a86', dark: '#ffb3d1' },
      },
      {
        id: 'live-video-kitten',
        group: 'dynamic',
        live: true,
        tag: 'tag.live',
        video: 'video-kitten.mp4',
        thumb: assetUrl('video-kitten.jpg') + ', linear-gradient(180deg, #7fae74, #3f6b3a)',
        thumbPos: '50% 55%',
        art: 'background-image: linear-gradient(180deg, #86b877 0%, #5d8f52 55%, #35552f 100%);',
        fx: '',
        glass: { light: [243, 250, 240], dark: [14, 22, 12] },
        accent: { light: '#3f7a34', dark: '#a8e096' },
      },
      {
        id: 'live-video-puppy',
        group: 'dynamic',
        live: true,
        tag: 'tag.live',
        video: 'video-puppy.mp4',
        thumb: assetUrl('video-puppy.jpg') + ', linear-gradient(180deg, #d9e7c5, #7fa35f)',
        thumbPos: '56% 50%',
        art: 'background-image: linear-gradient(180deg, #dfeccb 0%, #9dc07c 55%, #5e7d47 100%);',
        fx: '',
        glass: { light: [248, 251, 243], dark: [20, 26, 16] },
        accent: { light: '#5f8a3d', dark: '#c7e6a4' },
      },

      {
        id: 'solid-abyss',
        group: 'solid',
        live: false,
        tag: 'tag.solid',
        thumb: 'radial-gradient(120% 95% at 50% -10%, #2f6c96, #0a1f31 70%)',
        art: 'background-image: radial-gradient(120% 95% at 50% -10%, #f3f8fc 0%, #dbe8f4 46%, #c2d6e9 100%);',
        artDark: 'background-image: radial-gradient(120% 95% at 50% -10%, #10314a 0%, #081c2b 52%, #040e18 100%);',
        glass: { light: [238, 245, 251], dark: [7, 21, 34] },
        accent: { light: '#1d5f8a', dark: '#7cc8f2' },
      },
      {
        id: 'solid-violet',
        group: 'solid',
        live: false,
        tag: 'tag.solid',
        thumb: 'radial-gradient(120% 95% at 50% -10%, #8a6fd0, #191233 70%)',
        art: 'background-image: radial-gradient(120% 95% at 50% -10%, #f7f4fc 0%, #e7e1f4 46%, #d3c9ea 100%);',
        artDark: 'background-image: radial-gradient(120% 95% at 50% -10%, #241a45 0%, #150f2c 52%, #0a0718 100%);',
        glass: { light: [242, 238, 250], dark: [19, 13, 36] },
        accent: { light: '#5b3f9e', dark: '#c3a8ff' },
      },
      {
        id: 'solid-pine',
        group: 'solid',
        live: false,
        tag: 'tag.solid',
        thumb: 'radial-gradient(120% 95% at 50% -10%, #3d7f63, #0b211a 70%)',
        art: 'background-image: radial-gradient(120% 95% at 50% -10%, #f2f8f4 0%, #dfeee6 46%, #c6ded1 100%);',
        artDark: 'background-image: radial-gradient(120% 95% at 50% -10%, #143a2c 0%, #0b241b 52%, #05130e 100%);',
        glass: { light: [238, 246, 241], dark: [8, 25, 19] },
        accent: { light: '#2b6b4f', dark: '#7fe0b0' },
      },
      {
        id: 'solid-ember',
        group: 'solid',
        live: false,
        tag: 'tag.solid',
        thumb: 'radial-gradient(120% 95% at 50% -10%, #c06a34, #25100a 70%)',
        art: 'background-image: radial-gradient(120% 95% at 50% -10%, #fdf5ee 0%, #f4e4d6 46%, #e6cdb8 100%);',
        artDark: 'background-image: radial-gradient(120% 95% at 50% -10%, #3a1a0e 0%, #21100a 52%, #110805 100%);',
        glass: { light: [250, 243, 236], dark: [26, 14, 9] },
        accent: { light: '#a4471f', dark: '#ffad7a' },
      },
      {
        id: 'solid-mist',
        group: 'solid',
        live: false,
        tag: 'tag.solid',
        thumb: 'radial-gradient(120% 95% at 50% -10%, #fbf8f0, #cfc7b4 80%)',
        art: 'background-image: radial-gradient(120% 95% at 50% -10%, #fdfbf5 0%, #f4efe3 46%, #e4dccb 100%);',
        artDark: 'background-image: radial-gradient(120% 95% at 50% -10%, #23262e 0%, #151820 52%, #0b0d12 100%);',
        glass: { light: [248, 246, 240], dark: [14, 16, 22] },
        accent: { light: '#6b6250', dark: '#e8dcc0' },
      },
      {
        id: 'solid-graphite',
        group: 'solid',
        live: false,
        tag: 'tag.solid',
        thumb: 'radial-gradient(120% 95% at 50% -10%, #5a626c, #141416 70%)',
        art: 'background-image: radial-gradient(120% 95% at 50% -10%, #f7f8f9 0%, #e7eaed 46%, #d2d7dd 100%);',
        artDark: 'background-image: radial-gradient(120% 95% at 50% -10%, #24272c 0%, #141619 52%, #090a0c 100%);',
        glass: { light: [240, 242, 244], dark: [12, 13, 15] },
        accent: { light: '#3f4750', dark: '#c8d2dc' },
      },

    ]

    /** Catalog rows currently offered in the picker. */
    var VISIBLE = CATALOG.filter(function (item) {
      return HIDDEN_GROUPS.indexOf(item.group) === -1 && HIDDEN_IDS.indexOf(item.id) === -1
    })

    var BY_ID = {}
    for (var c = 0; c < VISIBLE.length; c += 1) BY_ID[VISIBLE[c].id] = VISIBLE[c]

    //#endregion catalog

    //#region stylesheet

    var KEYFRAMES = ''
      + '@keyframes dshwp-zoom{from{transform:scale(1) translate3d(0,0,0)}to{transform:scale(1.18) translate3d(-4%,-2.2%,0)}}'
      + '@keyframes dshwp-zoom-soft{from{transform:scale(1) translate3d(0,0,0)}to{transform:scale(1.12) translate3d(-3%,-1.8%,0)}}'
      + '@keyframes dshwp-sway{from{transform:translate3d(-7%,2%,0)}to{transform:translate3d(7%,-2%,0)}}'
      + '@keyframes dshwp-rise{from{transform:translate3d(0,9%,0)}to{transform:translate3d(0,-14%,0)}}'
      + '@keyframes dshwp-breathe{from{opacity:0.2}to{opacity:1}}'
      + '@keyframes dshwp-pulse{from{opacity:0.1}to{opacity:1}}'
      + '@keyframes dshwp-twinkle{from{opacity:0.25}to{opacity:1}}'
      + '@keyframes dshwp-thumb-live{from{transform:scale(1)}to{transform:scale(1.18)}}'

    /**
     * Base wallpaper-layer rules plus the glass-alpha axes.
     *
     * `--dshwp-s` is the single value the strength slider writes (0.30–0.92).
     * Each palette derives its own alpha curve from it: the lighter white glass
     * needs more alpha than the dark tint to keep dark text readable, so the same
     * slider position reads as the same *amount* of glass, not the same alpha.
     *
     * PRECONDITION: the host's theme presenter projects `--dsw-alias-*` tokens as
     * inline custom properties on `<body>` (ui-layout theme-presenter). The
     * `--dshwp-a-*` variables are declared on `body` for that reason — they must
     * resolve on the same element that carries the tokens. If a future host moves
     * the token projection to `<html>`, declare these variables there too.
     */
    var WALLPAPER_BASE = ''
      + 'html[data-dshwp] body::before,html[data-dshwp] body::after{'
      + 'content:"";position:fixed;inset:0;z-index:-2;pointer-events:none;'
      + 'background-color:transparent;background-repeat:no-repeat;background-position:center;background-size:cover;'
      + '}'
      + 'html[data-dshwp] body::after{z-index:-1}'
      + 'html[data-dshwp="custom"] body::before{background-image:var(--dshwp-custom)}'
      + 'html[data-dshwp-motion="full"] body::before,html[data-dshwp-motion="full"] body::after{will-change:transform,opacity}'
      + 'html[data-dshwp-motion="light"] body::before{animation:none!important}'
      + 'html[data-dshwp-motion="light"] body::after{animation:dshwp-breathe 9s ease-in-out infinite alternate!important;will-change:opacity}'
      + 'html[data-dshwp-motion="light"] .dshwp-thumb[data-live]{animation:none!important}'
      + 'html[data-dshwp-motion="off"] body::before,html[data-dshwp-motion="off"] body::after{animation:none!important}'
      + 'html[data-dshwp-motion="off"] .dshwp-thumb[data-live]{animation:none!important}'
      + 'html[data-dshwp]{--dshwp-s:0.62}'
      + 'html[data-dshwp] body{'
      + '--dshwp-a-base:calc(0.30 + 0.36*var(--dshwp-s));'
      + '--dshwp-a-side:calc(0.48 + 0.34*var(--dshwp-s));'
      + '--dshwp-a-l1:calc(0.72 + 0.22*var(--dshwp-s));'
      + '--dshwp-a-l2:calc(0.82 + 0.14*var(--dshwp-s));'
      + '--dshwp-a-l3:calc(0.86 + 0.10*var(--dshwp-s));'
      + '--dshwp-a-overlay:calc(0.93 + 0.05*var(--dshwp-s));'
      + '--dshwp-a-module:calc(0.78 + 0.12*var(--dshwp-s));'
      + '--dshwp-a-code:calc(0.52 + 0.30*var(--dshwp-s));'
      + '--dshwp-a-inline:calc(0.45 + 0.28*var(--dshwp-s));'
      + '--dshwp-a-input:calc(0.68 + 0.20*var(--dshwp-s))'
      + '}'
      + 'html[data-dshwp] body[data-ds-dark-theme]{'
      + '--dshwp-a-base:calc(0.12 + 0.30*var(--dshwp-s));'
      + '--dshwp-a-side:calc(0.30 + 0.30*var(--dshwp-s));'
      + '--dshwp-a-l1:calc(0.62 + 0.26*var(--dshwp-s));'
      + '--dshwp-a-l2:calc(0.72 + 0.20*var(--dshwp-s));'
      + '--dshwp-a-l3:calc(0.78 + 0.16*var(--dshwp-s));'
      + '--dshwp-a-overlay:calc(0.88 + 0.08*var(--dshwp-s));'
      + '--dshwp-a-module:calc(0.68 + 0.16*var(--dshwp-s));'
      + '--dshwp-a-code:calc(0.46 + 0.28*var(--dshwp-s));'
      + '--dshwp-a-inline:calc(0.40 + 0.24*var(--dshwp-s));'
      + '--dshwp-a-input:calc(0.56 + 0.24*var(--dshwp-s))'
      + '}'

    /**
     * Picker row chrome: the shipped settings-row rhythm (16px/0, hairline
     * separator) collapsed into a summary line, with the gallery behind one
     * disclosure so the row weighs about as much as the font row.
     */
    var UI_STYLES = ''
      + '.dshwp-row{display:flex;flex-direction:column;gap:10px;padding:16px 0;border-bottom:0.5px solid var(--dsw-alias-border-l2)}'
      + '.dshwp-head{display:flex;align-items:flex-start;gap:12px}'
      + '.dshwp-headText{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}'
      + '.dshwp-title{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary)}'
      + '.dshwp-desc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}'
      + '.dshwp-switch{position:relative;flex:none;width:40px;height:22px;margin-top:2px;padding:0;border:0.5px solid var(--dsw-alias-border-l4);border-radius:999px;background:var(--dsw-alias-bg-module-platform);cursor:pointer;transition:background var(--ds-transition-duration-fast) var(--ds-ease-in-out)}'
      + '.dshwp-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary);border-color:transparent}'
      + '.dshwp-knob{position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:999px;background:var(--dsw-alias-switch-thumb);transition:transform var(--ds-transition-duration-fast) var(--ds-ease-in-out)}'
      + '.dshwp-switch[aria-checked="true"] .dshwp-knob{transform:translateX(18px)}'
      + '.dshwp-switch:focus-visible,.dshwp-disclosure:focus-visible,.dshwp-tile:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}'
      + '.dshwp-current{display:flex;align-items:center;gap:10px}'
      + '.dshwp-currentThumb{position:relative;flex:none;width:44px;height:30px;border-radius:var(--dsw-radius-sm);background-size:cover;background-position:center;background-repeat:no-repeat;box-shadow:inset 0 0 0 0.5px var(--dsw-alias-border-l4)}'
      + '.dshwp-currentDot{position:absolute;right:-3px;bottom:-3px;width:9px;height:9px;border-radius:999px;box-shadow:0 0 0 1.5px var(--dsw-alias-bg-layer-2)}'
      + '.dshwp-currentText{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}'
      + '.dshwp-currentName{font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}'
      + '.dshwp-currentState{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}'
      + '.dshwp-disclosure{display:inline-flex;align-items:center;gap:4px;flex:none;padding:2px 0;border:none;background:none;font:inherit;font-size:14px;line-height:22px;color:var(--dsw-alias-link);cursor:pointer;white-space:nowrap;text-decoration:underline;text-decoration-color:color-mix(in srgb, currentColor 45%, transparent);text-decoration-thickness:1px;text-underline-offset:2px}'
      + '.dshwp-disclosure:hover{text-decoration-color:currentColor}'
      + '.dshwp-chevron{transition:transform var(--ds-transition-duration-fast) var(--ds-ease-in-out)}'
      + '.dshwp-disclosure[aria-expanded="true"] .dshwp-chevron{transform:rotate(180deg)}'
      + '.dshwp-region{display:flex;flex-direction:column;gap:10px}'
      + '.dshwp-group{display:flex;flex-direction:column;gap:6px}'
      + '.dshwp-groupLabel{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}'
      + '.dshwp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}'
      + '.dshwp-tile{display:flex;flex-direction:column;padding:0;border:0.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);background:transparent;overflow:hidden;cursor:pointer;font:inherit;text-align:left;transition:border-color var(--ds-transition-duration-fast) var(--ds-ease-in-out)}'
      + '.dshwp-tile[aria-pressed="true"]{border-color:var(--dsw-alias-border-selected)}'
      + '.dshwp-tile[aria-pressed="true"] .dshwp-tileText{background:var(--dsw-alias-bg-module-platform)}'
      + '@media (hover:hover){.dshwp-tile:hover:not([aria-pressed="true"]){border-color:var(--dsw-alias-border-l4);background:var(--dsw-alias-interactive-bg-hover)}}'
      + '.dshwp-thumb{display:block;height:62px;background-size:cover;background-position:center;background-repeat:no-repeat}'
      + '.dshwp-thumb[data-live]{animation:dshwp-thumb-live 3s ease-in-out infinite alternate}'
      + '.dshwp-tileText{position:relative;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px;background:var(--dsw-alias-bg-layer-1)}'
      + '.dshwp-tileName{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px;line-height:18px;color:var(--dsw-alias-label-primary)}'
      + '.dshwp-tag{flex:none;font-size:12px;line-height:18px;padding:0 6px;border-radius:999px;border:0.5px solid var(--dsw-alias-border-l4);color:var(--dsw-alias-label-secondary)}'
      + '.dshwp-foot{display:flex;align-items:center;gap:10px;flex-wrap:wrap}'
      + '.dshwp-footLabel{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap}'
      + '.dshwp-footValue{font-size:12px;line-height:18px;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;white-space:nowrap}'
      + '.dshwp-range{flex:1 1 180px;min-width:120px;height:20px;margin:0;accent-color:var(--dsw-alias-brand-primary)}'
      + '.dshwp-range:disabled{opacity:0.45;cursor:default}'
      + '.dshwp-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}'
      + '.dshwp-footAction{display:flex;align-items:center;gap:8px;flex:1 1 auto;min-width:0;height:42px;margin:2px 0;padding:0 calc(var(--dsh-sidebar-row-padding,12px) - var(--dsh-sidebar-paint-inset,3px));border:none;border-inline:var(--dsh-sidebar-paint-inset,3px) solid transparent;border-radius:var(--dsw-radius-md);background:transparent;background-clip:padding-box;color:var(--dsw-alias-label-secondary);font:inherit;font-size:14px;line-height:22px;cursor:pointer}'
      + '@media (hover:hover){.dshwp-footAction:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}}'
      + '.dshwp-footAction[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}'
      + '.dshwp-footAction[data-wide="false"]{flex:none;width:36px;height:36px;margin:0;padding:0;border-inline:0;justify-content:center}'
      + '.dshwp-footAction:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}'
      + '.dshwp-footLabel{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}'
      + '.dshwp-footDot{flex:none;width:10px;height:10px;margin-left:auto;border-radius:999px}'
      + '.dshwp-pop{position:fixed;z-index:2;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;width:360px;max-width:calc(100vw - 24px);max-height:60vh;overflow:hidden;padding:12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-overlay);box-shadow:var(--dsw-elevation-prominent);outline:none}'
      + '.dshwp-popHead{display:flex;align-items:center;gap:8px}'
      + '.dshwp-popTitle{flex:1 1 auto;min-width:0;font-size:14px;line-height:22px;font-weight:500;color:var(--dsw-alias-label-primary)}'
      + '.dshwp-popBody{display:flex;flex-direction:column;gap:10px;overflow:auto;min-height:0;flex:1 1 auto;padding-right:2px}'
      + '.dshwp-popClose{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}'
      + '@media (hover:hover){.dshwp-popClose:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}}'
      + '.dshwp-popClose:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}'
      + '.dshwp-popSwitch{display:flex;align-items:center;gap:8px}'
      + '.dshwp-popSwitchLabel{font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary)}'
      + '.dshwp-pop .dshwp-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}'
      + '.dshwp-pop .dshwp-thumb{height:46px}'
      + '.dshwp-pop .dshwp-group{gap:4px}'
      + '.dshwp-pop .dshwp-tileText{padding:4px 6px}'
      + '.dshwp-pop .dshwp-tag{padding:0 4px}'
      + '.dshwp-pop .dshwp-foot{gap:8px}'
      + '.dshwp-customTile{position:relative;display:flex;min-width:0}'
      + '.dshwp-customTile .dshwp-tile{flex:1 1 auto;min-width:0}'
      + '.dshwp-customDelete{position:absolute;top:4px;right:4px;z-index:2;display:flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:none;border-radius:999px;background:rgba(0,0,0,0.45);color:#ffffff;font:inherit;font-size:13px;line-height:1;cursor:pointer;opacity:0;transition:opacity var(--ds-transition-duration-fast) var(--ds-ease-in-out)}'
      + '.dshwp-customTile:hover .dshwp-customDelete,.dshwp-customTile:focus-within .dshwp-customDelete{opacity:1}'
      + '@media (hover:none){.dshwp-customDelete{opacity:1}}'
      + '.dshwp-importArt{display:flex;align-items:center;justify-content:center;height:62px;font-size:26px;line-height:1;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-1)}'
      + '.dshwp-pop .dshwp-importArt{height:46px;font-size:20px}'
      + '.dshwp-importTile[disabled]{opacity:0.6;cursor:default}'
      + '.dshwp-error{font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}'
      + '.dshwp-colorInput{position:absolute;left:0;bottom:0;width:1px;height:1px;padding:0;border:0;opacity:0;pointer-events:none}'
      + '.dshwp-swatches{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}'
      + '.dshwp-swatch{width:18px;height:18px;padding:0;border:0.5px solid var(--dsw-alias-border-l4);border-radius:999px;box-sizing:border-box;cursor:pointer}'
      + '.dshwp-swatch[aria-pressed="true"]{box-shadow:0 0 0 2px var(--dsw-alias-border-selected)}'
      + '.dshwp-swatch:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}'
      + '.dshwp-motion{display:flex;align-items:center;gap:8px;flex-wrap:wrap}'
      + '.dshwp-motionLabel{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);white-space:nowrap}'
      + '.dshwp-motionChips{display:inline-flex;gap:4px}'
      + '.dshwp-chip{height:24px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l4);border-radius:999px;background:transparent;font:inherit;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);cursor:pointer}'
      + '.dshwp-chip[aria-pressed="true"]{border-color:var(--dsw-alias-border-selected);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary)}'
      + '.dshwp-chip:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}'
      + '.dshwp-popPalette{display:flex;align-items:center;justify-content:center;width:28px;height:28px;margin-left:auto;padding:0;border:0.5px solid var(--dsw-alias-border-l4);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}'
      + '.dshwp-popPalette svg{width:15px;height:15px}'
      + '.dshwp-popPalette[aria-expanded="true"]{border-color:var(--dsw-alias-border-selected);color:var(--dsw-alias-label-primary)}'
      + '@media (hover:hover){.dshwp-popPalette:hover{color:var(--dsw-alias-label-primary)}}'
      + '.dshwp-popPalette:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}'
      + '.dshwp-palette{position:fixed;z-index:3;pointer-events:auto;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;width:300px;max-width:calc(100vw - 16px);padding:12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-overlay);box-shadow:var(--dsw-elevation-prominent)}'
      + '.dshwp-paletteHead{display:flex;align-items:center;justify-content:space-between;gap:8px}'
      + '.dshwp-paletteTitle{font-size:14px;line-height:22px;font-weight:500;color:var(--dsw-alias-label-primary)}'
      + '.dshwp-paletteRow{display:flex;align-items:center;gap:10px;min-width:0}'
      + '.dshwp-paletteSwatch{flex:none;width:44px;height:44px;padding:0;border:0.5px solid var(--dsw-alias-border-l4);border-radius:12px;cursor:pointer}'
      + '.dshwp-paletteMeta{min-width:0;display:flex;flex-direction:column;gap:2px}'
      + '.dshwp-paletteHex{font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}'
      + '.dshwp-paletteHint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}'
      + '.dshwp-paletteExit{align-self:flex-start;padding:2px 0;border:none;background:none;font:inherit;font-size:12px;line-height:18px;color:var(--dsw-alias-link);cursor:pointer;text-decoration:underline;text-decoration-color:color-mix(in srgb, currentColor 45%, transparent)}'
      + '.dshwp-paletteExit:hover{text-decoration-color:currentColor}'

    /** One selector block per visible wallpaper; `artDark` follows for the flat colours. */
    function wallpaperBlocks(items) {
      var out = ''
      for (var i = 0; i < items.length; i += 1) {
        var item = items[i]
        out += 'html[data-dshwp="' + item.id + '"] body::before{' + item.art + '}'
        if (item.artDark) {
          out += 'html[data-dshwp="' + item.id + '"] body[data-ds-dark-theme]::before{' + item.artDark + '}'
        }
        if (item.fx) out += 'html[data-dshwp="' + item.id + '"] body::after{' + item.fx + '}'
      }
      return out
    }

    var STYLE_TEXT = WALLPAPER_BASE + KEYFRAMES + wallpaperBlocks(VISIBLE)
      + '@media (prefers-reduced-motion:reduce){html[data-dshwp] body::before,html[data-dshwp] body::after{animation:none!important}.dshwp-thumb[data-live]{animation:none!important}}'
      + UI_STYLES

    //#endregion stylesheet

    //#region palette

    /**
     * Build the translucent surface layer for one wallpaper.
     *
     * Only the *hue* of the glass is baked in here: every alpha is a reference to
     * an `--dshwp-a-*` variable that the stylesheet derives from `--dshwp-s` (the
     * strength slider) for the active palette. Dragging the slider therefore
     * writes one custom property instead of re-registering a theme layer, and a
     * light/dark switch re-resolves the same tokens without help.
     *
     * Deliberately NOT overridden: the accent/label/border/hover tokens. Host
     * controls (primary buttons, focus rings, switches, links) keep their own
     * palette so the wallpaper never leaves them with a mismatched hover state.
     */
    function buildTokens(wallpaper) {
      var l = wallpaper.glass.light
      var d = wallpaper.glass.dark
      function pair(alphaVariable) {
        return {
          light: 'rgb(' + l[0] + ' ' + l[1] + ' ' + l[2] + ' / var(' + alphaVariable + '))',
          dark: 'rgb(' + d[0] + ' ' + d[1] + ' ' + d[2] + ' / var(' + alphaVariable + '))',
        }
      }
      return {
        '--dsw-alias-bg-base': pair('--dshwp-a-base'),
        '--dsw-specific-sidebar-fill': pair('--dshwp-a-side'),
        '--dsw-alias-bg-layer-1': pair('--dshwp-a-l1'),
        '--dsw-alias-bg-layer-2': pair('--dshwp-a-l2'),
        '--dsw-alias-bg-layer-3': pair('--dshwp-a-l3'),
        '--dsw-alias-bg-overlay': pair('--dshwp-a-overlay'),
        '--dsw-alias-bg-module-platform': pair('--dshwp-a-module'),
        '--dsw-alias-markdown-code-block': pair('--dshwp-a-code'),
        '--dsw-alias-markdown-inline-code': pair('--dshwp-a-inline'),
        '--dsw-specific-input-major': pair('--dshwp-a-input'),
      }
    }

    /** Parse `#rrggbb` (or `#rgb`) into an RGB triple. */
    function parseHex(hex) {
      var value = String(hex || '').trim()
      if (/^#[0-9a-fA-F]{3}$/.test(value)) {
        value = '#' + value[1] + value[1] + value[2] + value[2] + value[3] + value[3]
      }
      if (!/^#[0-9a-fA-F]{6}$/.test(value)) return null
      return [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)]
    }

    /** Two-digit hex pair for one RGB channel. */
    function hexPair(value) {
      var clamped = Math.max(0, Math.min(255, Math.round(value)))
      return (clamped < 16 ? '0' : '') + clamped.toString(16)
    }

    /** `#rrggbb` from an RGB triple. */
    function toHexColor(rgb) {
      return '#' + hexPair(rgb[0]) + hexPair(rgb[1]) + hexPair(rgb[2])
    }

    /** Linear channel blend: `a` when t=0, `b` when t=1. */
    function mixRgb(a, b, t) {
      return [
        Math.round(a[0] * (1 - t) + b[0] * t),
        Math.round(a[1] * (1 - t) + b[1] * t),
        Math.round(a[2] * (1 - t) + b[2] * t),
      ]
    }

    /** WCAG relative luminance of an sRGB triple (0 = black, 1 = white). */
    function relativeLuminance(rgb) {
      function channel(value) {
        var c = value / 255
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
      }
      return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2])
    }

    /**
     * Paint data for the user-picked background colour: a tinted glass palette, a
     * matching accent dot, and ink/border overrides fixed to that background so
     * text stays legible whether the app is in light or dark scheme.
     */
    function colorStyle(hex) {
      var rgb = parseHex(hex) || parseHex(DEFAULT_STATE.color) || [27, 42, 74]
      var light = relativeLuminance(rgb) > 0.35
      var glass = light ? mixRgb(rgb, [255, 255, 255], 0.86) : mixRgb(rgb, [8, 10, 14], 0.82)
      var accent = light ? mixRgb(rgb, [0, 0, 0], 0.45) : mixRgb(rgb, [255, 255, 255], 0.55)
      var ink = light
        ? { primary: '#15181f', secondary: '#3c424d', tertiary: '#5d6472', border1: 'rgba(15, 20, 30, 0.10)', border2: 'rgba(15, 20, 30, 0.18)' }
        : { primary: '#f4f6f9', secondary: '#c4cbd6', tertiary: '#98a2b0', border1: 'rgba(255, 255, 255, 0.10)', border2: 'rgba(255, 255, 255, 0.18)' }
      var paint = { glass: { light: glass, dark: glass }, accent: { light: toHexColor(accent), dark: toHexColor(accent) } }
      var tokens = buildTokens(paint)
      function pair(value) { return { light: value, dark: value } }
      tokens['--dsw-alias-label-primary'] = pair(ink.primary)
      tokens['--dsw-alias-label-secondary'] = pair(ink.secondary)
      tokens['--dsw-alias-label-tertiary'] = pair(ink.tertiary)
      tokens['--dsw-alias-border-l1'] = pair(ink.border1)
      tokens['--dsw-alias-border-l2'] = pair(ink.border2)
      return { tokens: tokens, accent: paint.accent, light: light, rgb: rgb }
    }

    //#endregion palette

    //#region dictionaries

    var ZH = {
      'title': '壁纸主题',
      'hint': '给整个界面换上动态、主色或角色壁纸；界面面板会变成半透明玻璃。',
      'state.on': '使用中',
      'state.off': '已关闭 · 点缩略图重新开启',
      'change': '更换壁纸',
      'collapse': '收起',
      'strength': '玻璃强度',
      'strengthHint': '越高文字越清晰，壁纸越淡',
      'enable': '启用壁纸',
      'close': '关闭',
      'group.custom': '我的壁纸',
      'import': '导入壁纸',
      'importing': '导入中…',
      'deleteWallpaper': '删除壁纸',
      'deleteConfirm': '删除这张导入壁纸？',
      'importFailed': '导入失败：',
      'hostOffline': '壁纸服务未加载：请完全退出并重启应用后再导入。',
      'tag.custom': '导入',
      'motion': '动效',
      'motion.full': '完整',
      'motion.light': '轻松',
      'motion.off': '静止',
      'palette': '调色板',
      'palette.hint': '点色块或色卡把背景换成该颜色',
      'palette.exit': '退出纯色背景',
      'group.dynamic': '动态壁纸',
      'group.static': '静态壁纸',
      'group.solid': '主色壁纸',
      'tag.live': '动态',
      'tag.still': '静态',
      'tag.solid': '主色',
      'name.live-aurora': '极光穹顶',
      'name.color': '自定义颜色',
      'name.live-starfall': '星海漂流',
      'name.live-tide': '潮汐月光',
      'name.live-neon': '霓虹夜行',
      'name.live-cute-kitten': '小猫目光',
      'name.live-cute-sleepy': '打盹小猫',
      'name.live-cute-clouds': '粉彩云',
      'name.live-cute-blossom': '樱花天空',
      'name.live-video-kitten': '小猫散步',
      'name.live-video-puppy': '草地小狗',
      'name.solid-abyss': '深海蓝',
      'name.solid-violet': '暮光紫',
      'name.solid-pine': '松林绿',
      'name.solid-ember': '熔火橙',
      'name.solid-mist': '月白',
      'name.solid-graphite': '石墨黑',
    }

    var EN = {
      'title': 'Wallpaper themes',
      'hint': 'Dress the whole window in an animated, dominant-colour, or character wallpaper; interface panels become translucent glass.',
      'state.on': 'In use',
      'state.off': 'Off · pick a tile to turn it on',
      'change': 'Change wallpaper',
      'collapse': 'Collapse',
      'strength': 'Glass strength',
      'strengthHint': 'Higher keeps text crisper, lower shows more wallpaper',
      'enable': 'Enable wallpaper',
      'close': 'Close',
      'group.custom': 'My wallpapers',
      'import': 'Import wallpaper',
      'importing': 'Importing…',
      'deleteWallpaper': 'Delete wallpaper',
      'deleteConfirm': 'Delete this imported wallpaper?',
      'importFailed': 'Import failed: ',
      'hostOffline': 'The wallpaper service is not loaded: fully quit and restart the app before importing.',
      'tag.custom': 'Imported',
      'motion': 'Motion',
      'motion.full': 'Full',
      'motion.light': 'Light',
      'motion.off': 'Off',
      'palette': 'Colour palette',
      'palette.hint': 'Pick a swatch or colour card to tint the background',
      'palette.exit': 'Exit solid colour',
      'group.dynamic': 'Animated',
      'group.static': 'Static wallpapers',
      'group.solid': 'Dominant colour',
      'tag.live': 'Animated',
      'tag.still': 'Still',
      'tag.solid': 'Colour',
      'name.live-aurora': 'Aurora dome',
      'name.color': 'Custom colour',
      'name.live-starfall': 'Star drift',
      'name.live-tide': 'Moon tide',
      'name.live-neon': 'Neon night',
      'name.live-cute-kitten': 'Kitten gaze',
      'name.live-cute-sleepy': 'Sleepy kitten',
      'name.live-cute-clouds': 'Pastel clouds',
      'name.live-cute-blossom': 'Cherry sky',
      'name.live-video-kitten': 'Kitten walk',
      'name.live-video-puppy': 'Puppy on the lawn',
      'name.solid-abyss': 'Deep sea',
      'name.solid-violet': 'Dusk violet',
      'name.solid-pine': 'Pine shade',
      'name.solid-ember': 'Ember',
      'name.solid-mist': 'Moon white',
      'name.solid-graphite': 'Graphite',
    }

    //#endregion dictionaries

    //#region state

    /** Clamp an untrusted remembered selection to something this build can render. */
    function sanitize(value) {
      var input = value !== null && typeof value === 'object' ? value : {}
      var picked = input.id
      var known = typeof picked === 'string' && (
        picked === 'color'
        || Object.prototype.hasOwnProperty.call(BY_ID, picked)
        || (picked.indexOf(CUSTOM_PREFIX) === 0 && picked.length > CUSTOM_PREFIX.length)
      )
      var id = known ? picked : DEFAULT_STATE.id
      var strength = Number(input.strength)
      if (!Number.isFinite(strength)) strength = DEFAULT_STATE.strength
      strength = Math.round(Math.min(92, Math.max(30, strength)))
      var color = typeof input.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.color)
        ? input.color.toLowerCase()
        : DEFAULT_STATE.color
      var motion = input.motion === 'full' || input.motion === 'off' ? input.motion : DEFAULT_STATE.motion
      var previousId = typeof input.previousId === 'string'
        && input.previousId !== 'color'
        && (Object.prototype.hasOwnProperty.call(BY_ID, input.previousId)
          || (input.previousId.indexOf(CUSTOM_PREFIX) === 0 && input.previousId.length > CUSTOM_PREFIX.length))
        ? input.previousId
        : null
      return {
        enabled: input.enabled === undefined ? DEFAULT_STATE.enabled : input.enabled === true,
        id: id,
        strength: strength,
        color: color,
        motion: motion,
        previousId: previousId,
      }
    }

    function readCookie() {
      try {
        var match = document.cookie.match(/(?:^|;\s*)dsh-wallpaper-themes=([^;]*)/)
        if (!match) return DEFAULT_STATE
        return JSON.parse(decodeURIComponent(match[1]))
      } catch (error) {
        return DEFAULT_STATE
      }
    }

    function writeCookie(state) {
      try {
        var payload = encodeURIComponent(JSON.stringify(state))
        document.cookie = COOKIE + '=' + payload + '; path=/; max-age=31536000; SameSite=Lax'
      } catch (error) {
        /* Storage may be blocked; the selection still applies for this page. */
      }
    }

    function createStore() {
      var snapshot = sanitize(readCookie())
      var listeners = new Set()
      var onApply = function () {}
      var persistTimer = null
      /** Identity changes are rare and must survive a crash; strength changes are dragged. */
      function persistSoon() {
        if (persistTimer !== null) return
        persistTimer = setTimeout(function () {
          persistTimer = null
          writeCookie(snapshot)
        }, 180)
      }
      return {
        getSnapshot: function () { return snapshot },
        subscribe: function (listener) {
          listeners.add(listener)
          return function () { listeners.delete(listener) }
        },
        set: function (patch) {
          var next = sanitize(Object.assign({}, snapshot, patch))
          // Clicking the already-selected tile must not repaint the window; a
          // colour-only change still has to go through.
          if (next.enabled === snapshot.enabled && next.id === snapshot.id && next.strength === snapshot.strength
            && next.color === snapshot.color && next.motion === snapshot.motion && next.previousId === snapshot.previousId) return
          var structural = next.enabled !== snapshot.enabled || next.id !== snapshot.id
          snapshot = next
          if (structural) {
            if (persistTimer !== null) { clearTimeout(persistTimer); persistTimer = null }
            writeCookie(next)
          } else {
            persistSoon()
          }
          listeners.forEach(function (listener) { listener() })
          onApply(snapshot)
        },
        /** Flush a pending strength write (plugin teardown). */
        flush: function () {
          if (persistTimer !== null) { clearTimeout(persistTimer); persistTimer = null }
          writeCookie(snapshot)
        },
        onApply: function (callback) { onApply = callback },
      }
    }

    //#endregion state

    //#region imported wallpapers

    /** Map a host list payload to `{ id, name, url }` rows, dropping malformed entries. */
    function normalizeCustomItems(body) {
      if (body === null || typeof body !== 'object' || !Array.isArray(body.items)) throw new Error('bad-payload')
      var out = []
      for (var i = 0; i < body.items.length; i += 1) {
        var item = body.items[i]
        if (item === null || typeof item !== 'object') continue
        if (typeof item.id !== 'string' || item.id === '' || typeof item.url !== 'string') continue
        if (item.url.indexOf(API_BASE + '/') !== 0) continue
        out.push({
          id: item.id,
          name: typeof item.name === 'string' && item.name !== '' ? item.name : item.id,
          url: item.url,
        })
      }
      return out
    }

    /** Run one host call and return its JSON body, rejecting with the route's message. */
    function hostCall(path, init) {
      return fetch(path, init).then(function (response) {
        return response.json().catch(function () { return null }).then(function (body) {
          if (!response.ok || body === null || body.ok !== true) {
            throw new Error(body !== null && typeof body.message === 'string' ? body.message : 'http ' + String(response.status))
          }
          return body
        })
      })
    }

    /** GET the imported-wallpaper list. */
    function fetchCustomWallpapers() {
      return hostCall(API_BASE, { headers: { accept: 'application/json' } }).then(normalizeCustomItems)
    }

    /** POST one image file and return the refreshed list payload. */
    function uploadCustomWallpaper(file) {
      var name = typeof file.name === 'string' && file.name !== '' ? file.name : 'wallpaper.png'
      return hostCall(API_BASE + '?name=' + encodeURIComponent(name), { method: 'POST', body: file })
    }

    /** DELETE one imported wallpaper by file stem. */
    function deleteCustomWallpaper(id) {
      return hostCall(API_BASE + '/' + encodeURIComponent(id), { method: 'DELETE' })
    }

    /** Observable holding the imported wallpapers plus load/import status. */
    function createCustomStore() {
      var snapshot = { loading: true, error: '', items: [] }
      var listeners = new Set()
      function emit(next) {
        snapshot = next
        listeners.forEach(function (listener) { listener() })
      }
      return {
        getSnapshot: function () { return snapshot },
        subscribe: function (listener) {
          listeners.add(listener)
          return function () { listeners.delete(listener) }
        },
        loading: function () { emit({ loading: true, error: '', items: snapshot.items }) },
        ready: function (items) { emit({ loading: false, error: '', items: items }) },
        fail: function (message) { emit({ loading: false, error: message, items: snapshot.items }) },
      }
    }

    //#endregion imported wallpapers

    //#region component

    /** `useSyncExternalStore` when React has it, a subscription-based fallback otherwise. */
    function useFallbackStoreState(subscribe, getSnapshot) {
      var pair = React.useState(getSnapshot)
      var setValue = pair[1]
      React.useEffect(function () {
        setValue(getSnapshot())
        return subscribe(function () { setValue(getSnapshot()) })
      }, [subscribe, getSnapshot])
      return pair[0]
    }

    var useStoreState = typeof React.useSyncExternalStore === 'function'
      ? function (subscribe, getSnapshot) { return React.useSyncExternalStore(subscribe, getSnapshot) }
      : useFallbackStoreState

    /** `useId` where React has it (stable unique ids for the disclosure wiring), a constant fallback otherwise. */
    var useRowId = typeof React.useId === 'function'
      ? function () { return React.useId() }
      : function () { return 'dshwp' }

    var GROUPS = [
      { id: 'dynamic', label: 'group.dynamic' },
      { id: 'static', label: 'group.static' },
      { id: 'solid', label: 'group.solid' },
    ].filter(function (group) { return HIDDEN_GROUPS.indexOf(group.id) === -1 })

    /** Small chevron for the disclosure; the host primitives package is off limits, so this is a local glyph. */
    function chevron() {
      return h('svg', {
        className: 'dshwp-chevron',
        width: 12,
        height: 12,
        viewBox: '0 0 12 12',
        'aria-hidden': true,
        focusable: false,
      }, h('path', {
        d: 'M2.5 4.25 L6 7.75 L9.5 4.25',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    /** One gallery tile: thumbnail + name + static/animated/colour tag. */
    function wallpaperTile(item, state, t, store) {
      var name = t('name.' + item.id)
      var tag = t(item.tag)
      return h('button', {
        key: item.id,
        type: 'button',
        className: 'dshwp-tile',
        'aria-pressed': state.id === item.id,
        title: name + ' · ' + tag,
        onClick: function () { store.set({ id: item.id, enabled: true }) },
      },
      h('span', {
        className: 'dshwp-thumb',
        'data-live': item.live ? 'true' : undefined,
        style: {
          backgroundImage: item.thumb,
          backgroundPosition: item.thumbPos || 'center',
        },
      }),
      h('span', { className: 'dshwp-tileText' },
        h('span', { className: 'dshwp-tileName' }, name),
        h('span', { className: 'dshwp-tag' }, tag),
      ),
      )
    }

    /** Group sections shared by the Settings row and the sidebar popover, the imported set, and motion quality. */
    function gallerySections(state, t, store, CustomSection, MotionRow) {
      var sections = GROUPS.map(function (group) {
        var tiles = VISIBLE.filter(function (item) { return item.group === group.id })
          .map(function (item) { return wallpaperTile(item, state, t, store) })
        return h('div', { className: 'dshwp-group', key: group.id },
          h('div', { className: 'dshwp-groupLabel' }, t(group.label)),
          h('div', { className: 'dshwp-grid', role: 'group', 'aria-label': t(group.label) }, tiles),
        )
      })
      sections.push(h(CustomSection, { key: 'custom', t: t }))
      sections.push(h(MotionRow, { key: 'motion', t: t }))
      return sections
    }

    /**
     * Motion quality selector: full animation, a cheap "light" mode (static art
     * plus one gentle opacity breath) or a fully static layer. The light mode is
     * the default because full-screen transform animations cost real GPU time.
     */
    function createMotionRow(store) {
      return function MotionRow(props) {
        var t = props.t
        var state = useStoreState(store.subscribe, store.getSnapshot)
        var options = [
          { id: 'full', label: 'motion.full' },
          { id: 'light', label: 'motion.light' },
          { id: 'off', label: 'motion.off' },
        ]
        return h('div', { className: 'dshwp-motion' },
          h('span', { className: 'dshwp-motionLabel' }, t('motion')),
          h('div', { className: 'dshwp-motionChips', role: 'group', 'aria-label': t('motion') },
            options.map(function (option) {
              return h('button', {
                key: option.id,
                type: 'button',
                className: 'dshwp-chip',
                'aria-pressed': state.motion === option.id,
                onClick: function () { store.set({ motion: option.id }) },
              }, t(option.label))
            }),
          ),
        )
      }
    }

    /** Bottom-right palette glyph. */
    function paletteIcon() {
      return h('svg', {
        width: 20,
        height: 20,
        viewBox: '0 0 20 20',
        'aria-hidden': true,
        focusable: false,
      },
      h('path', {
        d: 'M10 2.5 C 5.9 2.5 2.5 5.5 2.5 9.5 C 2.5 13.5 5.9 16.5 10 16.5 C 11 16.5 11.6 15.9 11.6 15.1 C 11.6 14.3 11 13.8 11 13.1 C 11 12.3 11.7 11.8 12.6 11.8 L 14.5 11.8 C 16.4 11.8 17.5 10.3 17.5 8.4 C 17.5 5.1 14.2 2.5 10 2.5 Z',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.4,
      }),
      h('circle', { cx: 6.6, cy: 8, r: 1.15, fill: 'currentColor' }),
      h('circle', { cx: 9.4, cy: 5.6, r: 1.15, fill: 'currentColor' }),
      h('circle', { cx: 13.2, cy: 6.4, r: 1.15, fill: 'currentColor' }),
      )
    }

    /**
     * Floating colour palette in the bottom-right corner: a standalone tool that
     * tints the background, not an entry in the wallpaper gallery. Picking a
     * colour remembers the wallpaper it replaced so "Exit" can go back.
     */
    function createPalette(store, customStore, paletteStore) {
      return function WallpaperPalette(props) {
        var t = props.t
        var state = useStoreState(store.subscribe, store.getSnapshot)
        var snapshot = useStoreState(paletteStore.subscribe, paletteStore.getSnapshot)
        var anchor = snapshot.anchor
        var open = snapshot.open
        var colorInputRef = React.useRef(null)
        var panelRef = React.useRef(null)
        var positionPair = React.useState(null)
        var position = positionPair[0]
        var setPosition = positionPair[1]

        // Anchor the panel above the trigger's right edge, clamped to the viewport.
        React.useLayoutEffect(function () {
          if (!open || anchor === null) {
            setPosition(null)
            return undefined
          }
          function place() {
            var rect = anchor.getBoundingClientRect()
            var width = 300
            var right = window.innerWidth - rect.right
            var maxRight = window.innerWidth - width - 8
            if (right > maxRight) right = Math.max(8, maxRight)
            if (right < 8) right = 8
            var position = { right: Math.round(right) + 'px' }
            if (rect.top - 8 >= 260) {
              // Prefer opening upward: the trigger sits at the panel's bottom edge.
              position.bottom = Math.round(Math.max(8, window.innerHeight - rect.top + 8)) + 'px'
            } else {
              position.top = Math.round(Math.min(window.innerHeight - 260 - 8, rect.bottom + 8)) + 'px'
            }
            setPosition(position)
          }
          place()
          window.addEventListener('resize', place)
          return function () { window.removeEventListener('resize', place) }
        }, [open, anchor])

        React.useEffect(function () {
          if (!open) return undefined
          function onDown(event) {
            var panel = panelRef.current
            if (panel !== null && panel.contains(event.target)) return
            if (anchor !== null && anchor.contains(event.target)) return
            paletteStore.close()
          }
          function onKey(event) {
            if (event.key !== 'Escape') return
            event.stopPropagation()
            paletteStore.close()
          }
          document.addEventListener('mousedown', onDown, true)
          document.addEventListener('keydown', onKey, true)
          return function () {
            document.removeEventListener('mousedown', onDown, true)
            document.removeEventListener('keydown', onKey, true)
          }
        }, [open, anchor])

        function applyColor(hex) {
          var patch = { color: hex, id: 'color', enabled: true }
          if (state.id !== 'color') patch.previousId = state.id
          store.set(patch)
        }
        function exitColor() {
          var target = state.previousId
          if (target === null || typeof target !== 'string') target = DEFAULT_STATE.id
          if (target.indexOf(CUSTOM_PREFIX) === 0 && findCustomItem(customStore, target.slice(CUSTOM_PREFIX.length)) === null) {
            target = DEFAULT_STATE.id
          }
          store.set({ id: target, enabled: true, previousId: null })
        }
        if (!open || anchor === null || position === null) return null
        var color = state.color
        return h('div', {
          className: 'dshwp-palette',
          id: PALETTE_PANEL_ID,
          role: 'dialog',
          'aria-label': t('palette'),
          tabIndex: -1,
          ref: panelRef,
          style: position,
        },
        h('div', { className: 'dshwp-paletteHead' },
          h('div', { className: 'dshwp-paletteTitle' }, t('palette')),
          h('button', {
            type: 'button',
            className: 'dshwp-popClose',
            'aria-label': t('close'),
            title: t('close'),
            onClick: function () { paletteStore.close() },
          }, closeIcon()),
        ),
        h('div', { className: 'dshwp-paletteRow' },
          h('button', {
            type: 'button',
            className: 'dshwp-paletteSwatch',
            style: { background: color },
            'aria-label': t('palette'),
            title: t('palette'),
            onClick: function () {
              if (colorInputRef.current !== null) colorInputRef.current.click()
            },
          }),
          h('div', { className: 'dshwp-paletteMeta' },
            h('span', { className: 'dshwp-paletteHex' }, color.toUpperCase()),
            h('span', { className: 'dshwp-paletteHint' }, t('palette.hint')),
          ),
        ),
        h('input', {
          type: 'color',
          value: color,
          className: 'dshwp-colorInput',
          ref: colorInputRef,
          'aria-label': t('palette'),
          onChange: function (event) { applyColor(event.target.value) },
        }),
        h('div', { className: 'dshwp-swatches' }, PRESET_COLORS.map(function (hex) {
          return h('button', {
            key: hex,
            type: 'button',
            className: 'dshwp-swatch',
            'aria-label': hex,
            title: hex,
            'aria-pressed': state.id === 'color' && color === hex,
            style: { background: hex },
            onClick: function () { applyColor(hex) },
          })
        })),
        state.id === 'color'
          ? h('button', {
            type: 'button',
            className: 'dshwp-paletteExit',
            onClick: exitColor,
          }, t('palette.exit'))
          : null,
        )
      }
    }

    /**
     * "My wallpapers" group: imported tiles (each with a hover delete), an import
     * tile driving a hidden file input, and the load/import error line.
     */
    function createCustomSection(store, customStore, actions) {
      return function CustomSection(props) {
        var t = props.t
        var state = useStoreState(store.subscribe, store.getSnapshot)
        var custom = useStoreState(customStore.subscribe, customStore.getSnapshot)
        var inputRef = React.useRef(null)
        var message = ''
        if (custom.error !== '') {
          message = custom.error.indexOf('http 404') === 0 || custom.error === 'bad-payload'
            ? t('hostOffline')
            : t('importFailed') + ' ' + custom.error
        }
        var tiles = custom.items.map(function (item) {
          var selected = state.id === CUSTOM_PREFIX + item.id
          return h('div', { className: 'dshwp-customTile', key: item.id },
            h('button', {
              type: 'button',
              className: 'dshwp-tile',
              'aria-pressed': selected,
              title: item.name,
              onClick: function () { store.set({ id: CUSTOM_PREFIX + item.id, enabled: true }) },
            },
            h('span', {
              className: 'dshwp-thumb',
              style: { backgroundImage: 'url("' + item.url + '")', backgroundPosition: 'center' },
            }),
            h('span', { className: 'dshwp-tileText' },
              h('span', { className: 'dshwp-tileName' }, item.name),
              h('span', { className: 'dshwp-tag' }, t('tag.custom')),
            ),
            ),
            h('button', {
              type: 'button',
              className: 'dshwp-customDelete',
              'aria-label': t('deleteWallpaper'),
              title: t('deleteWallpaper'),
              onClick: function (event) {
                event.stopPropagation()
                if (typeof window !== 'undefined' && typeof window.confirm === 'function' && window.confirm(t('deleteConfirm')) !== true) return
                void actions.remove(item.id)
              },
            }, '×'),
          )
        })
        var importTile = h('button', {
          type: 'button',
          className: 'dshwp-tile dshwp-importTile',
          disabled: custom.loading,
          title: t('import'),
          onClick: function () {
            if (inputRef.current !== null) inputRef.current.click()
          },
        },
        h('span', { className: 'dshwp-importArt' }, custom.loading ? '…' : '+'),
        h('span', { className: 'dshwp-tileText' },
          h('span', { className: 'dshwp-tileName' }, custom.loading ? t('importing') : t('import')),
        ),
        )
        return h('div', { className: 'dshwp-group' },
          h('div', { className: 'dshwp-groupLabel' }, t('group.custom')),
          h('div', { className: 'dshwp-grid' }, tiles.concat([importTile])),
          h('input', {
            type: 'file',
            accept: 'image/png,image/jpeg,image/webp,image/gif,image/avif',
            multiple: true,
            hidden: true,
            ref: inputRef,
            onChange: function (event) {
              // Copy the FileList BEFORE clearing the input: the live FileList is
              // emptied by `input.value = ''`, so reading it afterwards imported
              // nothing at all.
              var picked = []
              var list = event.target.files
              for (var i = 0; i < list.length; i += 1) picked.push(list[i])
              event.target.value = ''
              void actions.importFiles(picked)
            },
          }),
          message === '' ? null : h('div', { className: 'dshwp-error' }, message),
        )
      }
    }

    /** Home-page header glyph: a framed picture with a moon and a hill. */
    function wallpaperIcon() {
      return h('svg', {
        width: 16,
        height: 16,
        viewBox: '0 0 16 16',
        'aria-hidden': true,
        focusable: false,
      },
      h('rect', { x: 2, y: 2.5, width: 12, height: 11, rx: 2.5, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3 }),
      h('circle', { cx: 10.5, cy: 5.8, r: 1.25, fill: 'currentColor' }),
      h('path', { d: 'M2.8 11.8 L6.3 8.2 L8.6 10.4 L10.6 8.6 L13.2 11.8 Z', fill: 'currentColor' }),
      )
    }

    /** Dialog close glyph. */
    function closeIcon() {
      return h('svg', { width: 12, height: 12, viewBox: '0 0 12 12', 'aria-hidden': true, focusable: false },
        h('path', { d: 'M2.5 2.5 L9.5 9.5 M9.5 2.5 L2.5 9.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))
    }

    /** Observable for the sidebar popover: whether it is open and which element it sits above. */
    function createOpenStore() {
      var state = { open: false, anchor: null }
      var listeners = new Set()
      function emit(next) {
        state = next
        listeners.forEach(function (listener) { listener() })
      }
      return {
        getSnapshot: function () { return state },
        subscribe: function (listener) {
          listeners.add(listener)
          return function () { listeners.delete(listener) }
        },
        openAt: function (anchor) { emit({ open: true, anchor: anchor }) },
        close: function () {
          if (!state.open) return
          emit({ open: false, anchor: null })
        },
      }
    }

    /** Find one imported wallpaper by file stem. */
    function findCustomItem(customStore, stem) {
      var items = customStore.getSnapshot().items
      for (var i = 0; i < items.length; i += 1) {
        if (items[i].id === stem) return items[i]
      }
      return null
    }

    /**
     * Summary-line data for the current selection, built-in, imported or the
     * user-picked colour. Imported wallpapers and the colour have no catalog
     * entry, so this is the single place that knows how to describe them.
     */
    function summaryOf(id, customStore, t, color) {
      if (id === 'color') {
        var paint = colorStyle(color)
        return {
          thumb: 'linear-gradient(0deg, ' + color + ', ' + color + ')',
          thumbPos: 'center',
          accent: paint.accent,
          label: t('name.color') + ' · ' + color.toUpperCase(),
        }
      }
      if (id.indexOf(CUSTOM_PREFIX) === 0) {
        var item = findCustomItem(customStore, id.slice(CUSTOM_PREFIX.length))
        if (item !== null) {
          return {
            thumb: 'url("' + item.url + '")',
            thumbPos: 'center',
            accent: CUSTOM_STYLE.accent,
            label: item.name + ' · ' + t('tag.custom'),
          }
        }
        return { thumb: '', thumbPos: 'center', accent: CUSTOM_STYLE.accent, label: t('group.custom') }
      }
      var builtin = BY_ID[id]
      if (builtin === undefined) {
        return { thumb: '', thumbPos: 'center', accent: CUSTOM_STYLE.accent, label: t('group.custom') }
      }
      return {
        thumb: builtin.thumb,
        thumbPos: builtin.thumbPos || 'center',
        accent: builtin.accent,
        label: t('name.' + builtin.id) + ' · ' + t(builtin.tag),
      }
    }

    /**
     * Sidebar-foot action, rendered in the row directly above the user/account
     * row (`sidebar.footer.action` stacks above the settings/account seat in both
     * sidebar widths). Rail mode drops the label and the accent dot.
     */
    function createFooterAction(store, openStore, customStore) {
      return function WallpaperFooterAction(props) {
        var t = props.t
        var wide = props.wide !== false
        var state = useStoreState(store.subscribe, store.getSnapshot)
        var snapshot = useStoreState(openStore.subscribe, openStore.getSnapshot)
        useStoreState(customStore.subscribe, customStore.getSnapshot)
        var accent = summaryOf(state.id, customStore, t, state.color).accent
        return h('button', {
          type: 'button',
          className: 'dshwp-footAction',
          'data-wide': wide ? 'true' : 'false',
          'aria-label': t('title'),
          title: t('title'),
          'aria-haspopup': 'dialog',
          'aria-expanded': snapshot.open,
          'aria-controls': snapshot.open ? POPOVER_ID : undefined,
          onClick: function (event) {
            if (snapshot.open) openStore.close()
            else openStore.openAt(event.currentTarget)
          },
        },
        wallpaperIcon(),
        wide ? h('span', { className: 'dshwp-footLabel' }, t('title')) : null,
        wide
          ? h('span', {
            className: 'dshwp-footDot',
            style: { background: 'linear-gradient(135deg, ' + accent.light + ', ' + accent.dark + ')' },
          })
          : null,
        )
      }
    }

    /**
     * Gallery popover, mounted in `shell.overlay`: it floats just above the
     * sidebar button (below it when the window is short) without a mask, so the
     * app stays usable. Escape or a click outside closes it; window resize
     * re-anchors it.
     */
    function createPopover(store, openStore, CustomSection, MotionRow, paletteStore) {
      return function WallpaperPopover(props) {
        var t = props.t
        var snapshot = useStoreState(openStore.subscribe, openStore.getSnapshot)
        var paletteSnapshot = useStoreState(paletteStore.subscribe, paletteStore.getSnapshot)
        var state = useStoreState(store.subscribe, store.getSnapshot)
        var panelRef = React.useRef(null)
        var positionPair = React.useState(null)
        var position = positionPair[0]
        var setPosition = positionPair[1]
        var open = snapshot.open
        var anchor = snapshot.anchor
        React.useLayoutEffect(function () {
          if (!open || anchor === null) return undefined
          function place() {
            var rect = anchor.getBoundingClientRect()
            var width = 360
            var tall = 460
            var left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))
            setPosition(rect.top > tall + 24
              ? { left: left, bottom: Math.round(window.innerHeight - rect.top + 8) }
              : { left: left, top: Math.round(rect.bottom + 8) })
          }
          place()
          window.addEventListener('resize', place)
          return function () { window.removeEventListener('resize', place) }
        }, [open, anchor])
        React.useEffect(function () {
          if (!open && position !== null) setPosition(null)
        }, [open, position])
        React.useEffect(function () {
          if (!open) paletteStore.close()
        }, [open])
        React.useEffect(function () {
          if (!open) return undefined
          function onDown(event) {
            var panel = panelRef.current
            if (panel !== null && panel.contains(event.target)) return
            if (anchor !== null && anchor.contains(event.target)) return
            var palette = document.getElementById(PALETTE_PANEL_ID)
            if (palette !== null && palette.contains(event.target)) return
            openStore.close()
          }
          function onKey(event) {
            if (event.key !== 'Escape') return
            event.stopPropagation()
            openStore.close()
          }
          document.addEventListener('mousedown', onDown, true)
          document.addEventListener('keydown', onKey, true)
          return function () {
            document.removeEventListener('mousedown', onDown, true)
            document.removeEventListener('keydown', onKey, true)
          }
        }, [open, anchor])
        if (!open || anchor === null || position === null) return null
        return h('div', {
          className: 'dshwp-pop',
          id: POPOVER_ID,
          role: 'dialog',
          'aria-label': t('title'),
          tabIndex: -1,
          ref: panelRef,
          style: position,
        },
        h('div', { className: 'dshwp-popHead' },
          h('div', { className: 'dshwp-popTitle' }, t('title')),
          h('button', {
            type: 'button',
            className: 'dshwp-popClose',
            'aria-label': t('close'),
            title: t('close'),
            onClick: function () { openStore.close() },
          }, closeIcon()),
        ),
        h('div', { className: 'dshwp-popBody' },
          h('div', { className: 'dshwp-popSwitch' },
            h('button', {
              type: 'button',
              role: 'switch',
              'aria-checked': state.enabled,
              'aria-label': t('enable'),
              className: 'dshwp-switch',
              onClick: function () { store.set({ enabled: !state.enabled }) },
            }, h('span', { className: 'dshwp-knob' })),
            h('span', { className: 'dshwp-popSwitchLabel' }, t('enable')),
          ),
          gallerySections(state, t, store, CustomSection, MotionRow),
        ),
        h('div', { className: 'dshwp-foot' },
          h('label', { className: 'dshwp-footLabel', htmlFor: POPOVER_ID + '-strength' }, t('strength')),
          h('input', {
            id: POPOVER_ID + '-strength',
            type: 'range',
            min: 30,
            max: 92,
            step: 1,
            className: 'dshwp-range',
            value: state.strength,
            disabled: !state.enabled,
            'aria-valuetext': state.strength + '%',
            onChange: function (event) { store.set({ strength: Number(event.target.value) }) },
          }),
          h('span', { className: 'dshwp-footValue' }, state.strength + '%'),
          // Pinned to the visible bottom-right corner of the panel (outside the
          // scrolling body, so it never scrolls away).
          h('button', {
            type: 'button',
            className: 'dshwp-popPalette',
            'aria-label': t('palette'),
            title: t('palette'),
            'aria-haspopup': 'dialog',
            'aria-expanded': paletteSnapshot.open,
            'aria-controls': paletteSnapshot.open ? PALETTE_PANEL_ID : undefined,
            onClick: function (event) {
              if (paletteSnapshot.open) paletteStore.close()
              else paletteStore.openAt(event.currentTarget)
            },
          }, paletteIcon()),
        ),
        )
      }
    }

    /**
     * The picker row: a summary line (current wallpaper, on/off, one disclosure)
     * that expands into the three groups and the glass-strength slider. Collapsed
     * by default, so the row weighs about as much as a shipped settings row.
     */
    function createPickerRow(store, CustomSection, customStore, MotionRow) {
      return function WallpaperRow(props) {
        var t = props.t
        var uid = useRowId()
        var state = useStoreState(store.subscribe, store.getSnapshot)
        useStoreState(customStore.subscribe, customStore.getSnapshot)
        var openPair = React.useState(false)
        var open = openPair[0]
        var setOpen = openPair[1]
        var galleryId = uid + '-gallery'
        var strengthId = uid + '-strength'
        var summary = summaryOf(state.id, customStore, t, state.color)
        var sections = gallerySections(state, t, store, CustomSection, MotionRow)
        return h('div', { className: 'dshwp-row' },
          h('div', { className: 'dshwp-head' },
            h('div', { className: 'dshwp-headText' },
              h('div', { className: 'dshwp-title' }, t('title')),
              h('div', { className: 'dshwp-desc' }, t('hint')),
            ),
            h('button', {
              type: 'button',
              role: 'switch',
              'aria-checked': state.enabled,
              'aria-label': t('title'),
              className: 'dshwp-switch',
              onClick: function () { store.set({ enabled: !state.enabled }) },
            }, h('span', { className: 'dshwp-knob' })),
          ),
          h('div', { className: 'dshwp-current' },
            h('span', {
              className: 'dshwp-currentThumb',
              style: {
                backgroundImage: summary.thumb,
                backgroundPosition: summary.thumbPos,
              },
            }, h('span', {
              className: 'dshwp-currentDot',
              style: {
                background: 'linear-gradient(135deg, ' + summary.accent.light + ', ' + summary.accent.dark + ')',
              },
            })),
            h('span', { className: 'dshwp-currentText' },
              h('span', { className: 'dshwp-currentName' }, summary.label),
              h('span', { className: 'dshwp-currentState' }, state.enabled ? t('state.on') : t('state.off')),
            ),
            h('button', {
              type: 'button',
              className: 'dshwp-disclosure',
              'aria-expanded': open,
              'aria-controls': open ? galleryId : undefined,
              onClick: function () { setOpen(!open) },
            }, h('span', null, open ? t('collapse') : t('change')), chevron()),
          ),
          open
            ? h('div', { className: 'dshwp-region', id: galleryId },
              sections,
              h('div', { className: 'dshwp-foot' },
                h('label', { className: 'dshwp-footLabel', htmlFor: strengthId }, t('strength')),
                h('input', {
                  id: strengthId,
                  type: 'range',
                  min: 30,
                  max: 92,
                  step: 1,
                  className: 'dshwp-range',
                  value: state.strength,
                  disabled: !state.enabled,
                  'aria-valuetext': state.strength + '%',
                  onChange: function (event) { store.set({ strength: Number(event.target.value) }) },
                }),
                h('span', { className: 'dshwp-footValue' }, state.strength + '%'),
                h('span', { className: 'dshwp-hint' }, t('strengthHint')),
              ),
            )
            : null,
        )
      }
    }

    //#endregion component

    //#region plugin

    return {
      inject: ['slots', 'locale', 'theme'],
      /**
       * Apply once per activation: stylesheet, remembered wallpaper, and the picker row.
       * @param ctx - browser cordis context.
       */
      apply: function apply(ctx) {
        var store = createStore()
        var customStore = createCustomStore()
        var layer = null
        var appliedId = null
        var root = document.documentElement
        var colorLayer = null
        var colorTokenTimer = null
        var lastColorTokenAt = 0
        var videoLayer = null
        var videoSrc = ''

        /** Resolve one selection id to a built-in entry, the colour, or an imported file. */
        function resolveSelection(id) {
          if (id === 'color') {
            var color = store.getSnapshot().color
            return { kind: 'color', color: color }
          }
          if (id.indexOf(CUSTOM_PREFIX) === 0) {
            var item = findCustomItem(customStore, id.slice(CUSTOM_PREFIX.length))
            return item === null ? null : { kind: 'custom', item: item }
          }
          var wallpaper = BY_ID[id]
          if (wallpaper === undefined) return null
          if (typeof wallpaper.video === 'string' && wallpaper.video !== '') return { kind: 'video', item: wallpaper }
          return { kind: 'builtin', item: wallpaper }
        }

        /**
         * Own element that paints the user-picked colour.
         *
         * Painting through a custom property on `<html>` invalidates the inherited
         * style of the whole document on every colour step (the picker emits a
         * step continuously while dragging), so dragging janks. An inline
         * background colour on this one element invalidates only this element.
         */
        function ensureColorLayer() {
          if (colorLayer !== null) return colorLayer
          if (document.body === null || document.body === undefined) return null
          var element = document.createElement('div')
          element.setAttribute('data-dshwp-color-layer', '')
          element.style.position = 'fixed'
          element.style.inset = '0'
          element.style.zIndex = '-2'
          element.style.pointerEvents = 'none'
          element.style.display = 'none'
          document.body.append(element)
          colorLayer = element
          return element
        }

        /** Show/update the colour paint layer: one cheap inline write. */
        function paintColor(color) {
          var element = ensureColorLayer()
          if (element === null) return
          element.style.backgroundColor = color
          element.style.display = 'block'
        }

        /** Hide the colour layer while another wallpaper is active. */
        function hideColorLayer() {
          if (colorLayer !== null) colorLayer.style.display = 'none'
        }

        /** Create (once) the looping video layer used by real video wallpapers. */
        function ensureVideoLayer() {
          if (videoLayer !== null) return videoLayer
          if (document.body === null || document.body === undefined) return null
          var element = document.createElement('video')
          element.setAttribute('data-dshwp-video-layer', '')
          element.muted = true
          element.loop = true
          element.autoplay = true
          element.playsInline = true
          element.setAttribute('playsinline', '')
          element.setAttribute('disablepictureinpicture', '')
          element.preload = 'auto'
          element.style.position = 'fixed'
          element.style.inset = '0'
          element.style.width = '100%'
          element.style.height = '100%'
          element.style.objectFit = 'cover'
          element.style.zIndex = '-2'
          element.style.pointerEvents = 'none'
          element.style.display = 'none'
          document.body.append(element)
          videoLayer = element
          return element
        }

        /** Play one video wallpaper; `motion === 'off'` freezes it on its frame. */
        function playVideo(name, motion) {
          var element = ensureVideoLayer()
          if (element === null) return
          var src = API_BASE + '/assets/' + name
          if (videoSrc !== src) {
            videoSrc = src
            element.src = src
            try { element.load() } catch (error) { /* ignore */ }
          }
          element.style.display = 'block'
          if (motion === 'off') {
            try { element.pause() } catch (error) { /* ignore */ }
            return
          }
          var started = element.play()
          if (started !== undefined && started !== null && typeof started.catch === 'function') {
            started.catch(function () { /* autoplay policy or an unavailable asset */ })
          }
        }

        /** Hide the video layer while another wallpaper is active. */
        function hideVideo() {
          if (videoLayer === null) return
          try { videoLayer.pause() } catch (error) { /* ignore */ }
          videoLayer.style.display = 'none'
        }

        /** Rebuild the glass/ink token layer for the latest picked colour. */
        function rebuildColorTokens() {
          var snapshot = store.getSnapshot()
          if (!snapshot.enabled || snapshot.id !== 'color') return
          var paint = colorStyle(snapshot.color)
          try {
            layer = ctx.theme.overrideTokens(SOURCE, paint.tokens)
          } catch (error) {
            console.warn('[' + PACKAGE + '] token layer refused:', error)
          }
        }

        /** Leading-edge throttle: at most one token rebuild per 120 ms while dragging. */
        function scheduleColorTokens() {
          if (colorTokenTimer !== null) return
          var wait = Math.max(0, 120 - (Date.now() - lastColorTokenAt))
          colorTokenTimer = setTimeout(function () {
            colorTokenTimer = null
            lastColorTokenAt = Date.now()
            rebuildColorTokens()
          }, wait)
        }

        /**
         * Paint the stored selection.
         *
         * Built-in wallpapers select a generated stylesheet block by root
         * attribute; imported ones use the shared `custom` block plus a CSS
         * variable holding their served URL; the colour paints on its own layer.
         * The glass-strength axis is one custom property written on every change.
         */
        function applySelection() {
          var state = store.getSnapshot()
          var selection = state.enabled ? resolveSelection(state.id) : null
          root.style.setProperty('--dshwp-s', String(state.strength / 100))
          root.setAttribute('data-dshwp-motion', state.motion)
          if (selection !== null && selection.kind === 'color') {
            appliedId = 'color'
            root.setAttribute(ATTRIBUTE, 'color')
            root.style.removeProperty('--dshwp-custom')
            paintColor(selection.color)
            scheduleColorTokens()
            return
          }
          if (selection !== null && selection.kind === 'video') {
            if (colorTokenTimer !== null) {
              clearTimeout(colorTokenTimer)
              colorTokenTimer = null
            }
            hideColorLayer()
            root.setAttribute(ATTRIBUTE, 'video')
            root.style.removeProperty('--dshwp-custom')
            playVideo(selection.item.video, state.motion)
            var videoKey = 'video:' + selection.item.id
            if (videoKey !== appliedId) {
              if (layer !== null) {
                try { layer() } catch (error) { /* a previous layer may already be gone */ }
                layer = null
              }
              appliedId = videoKey
              try {
                layer = ctx.theme.overrideTokens(SOURCE, buildTokens(selection.item))
              } catch (error) {
                console.warn('[' + PACKAGE + '] token layer refused:', error)
              }
            }
            return
          }
          if (colorTokenTimer !== null) {
            clearTimeout(colorTokenTimer)
            colorTokenTimer = null
          }
          hideColorLayer()
          hideVideo()
          var key = selection === null
            ? null
            : selection.kind === 'custom' ? CUSTOM_PREFIX + selection.item.id : selection.item.id
          if (key === appliedId) return
          if (layer !== null) {
            try { layer() } catch (error) { /* a previous layer may already be gone */ }
            layer = null
          }
          appliedId = key
          if (selection === null) {
            root.removeAttribute(ATTRIBUTE)
            root.style.removeProperty('--dshwp-custom')
            return
          }
          if (selection.kind === 'custom') {
            root.setAttribute(ATTRIBUTE, 'custom')
            root.style.setProperty('--dshwp-custom', 'url("' + selection.item.url + '")')
            try {
              layer = ctx.theme.overrideTokens(SOURCE, buildTokens(CUSTOM_STYLE))
            } catch (error) {
              console.warn('[' + PACKAGE + '] token layer refused:', error)
            }
            return
          }
          root.setAttribute(ATTRIBUTE, selection.item.id)
          root.style.removeProperty('--dshwp-custom')
          try {
            layer = ctx.theme.overrideTokens(SOURCE, buildTokens(selection.item))
          } catch (error) {
            console.warn('[' + PACKAGE + '] token layer refused:', error)
          }
        }

        /** Reload the imported list from the host and repaint. */
        function refreshCustom() {
          customStore.loading()
          return fetchCustomWallpapers().then(function (items) {
            customStore.ready(items)
            // A remembered import that no longer exists falls back to the default,
            // instead of leaving the selection pointing at nothing.
            var snapshot = store.getSnapshot()
            if (snapshot.id.indexOf(CUSTOM_PREFIX) === 0 && resolveSelection(snapshot.id) === null) {
              store.set({ id: DEFAULT_STATE.id })
            }
            applySelection()
          }, function (error) {
            customStore.fail(error && error.message ? error.message : String(error))
          })
        }

        var customActions = {
          importFiles: function (fileList) {
            var files = []
            for (var i = 0; i < fileList.length; i += 1) files.push(fileList[i])
            if (files.length === 0) return Promise.resolve()
            customStore.loading()
            var chain = Promise.resolve()
            files.forEach(function (file) {
              chain = chain.then(function () {
                return uploadCustomWallpaper(file).then(function (body) {
                  customStore.ready(normalizeCustomItems(body))
                  var added = typeof body.added === 'string' ? body.added.replace(/\.[^./\\]*$/, '') : ''
                  if (added !== '') store.set({ id: CUSTOM_PREFIX + added, enabled: true })
                })
              })
            })
            return chain.then(function () { return undefined }, function (error) {
              customStore.fail(error && error.message ? error.message : String(error))
            })
          },
          remove: function (id) {
            return deleteCustomWallpaper(id).then(function (body) {
              customStore.ready(normalizeCustomItems(body))
              if (store.getSnapshot().id === CUSTOM_PREFIX + id) store.set({ id: DEFAULT_STATE.id, enabled: true })
            }, function (error) {
              customStore.fail(error && error.message ? error.message : String(error))
            })
          },
        }

        ctx.effect(function () {
          var style = document.createElement('style')
          style.setAttribute('data-dsh-wallpaper-themes', '')
          style.textContent = STYLE_TEXT
          document.head.append(style)
          applySelection()
          store.onApply(applySelection)
          return function () {
            style.remove()
            store.onApply(function () {})
            store.flush()
            if (colorTokenTimer !== null) {
              clearTimeout(colorTokenTimer)
              colorTokenTimer = null
            }
            if (colorLayer !== null) {
              try { colorLayer.remove() } catch (error) { /* already gone */ }
              colorLayer = null
            }
            if (videoLayer !== null) {
              try { videoLayer.pause() } catch (error) { /* ignore */ }
              try { videoLayer.remove() } catch (error) { /* already gone */ }
              videoLayer = null
              videoSrc = ''
            }
            if (layer !== null) {
              try { layer() } catch (error) { /* already disposed */ }
              layer = null
            }
            appliedId = null
            root.removeAttribute(ATTRIBUTE)
            root.removeAttribute('data-dshwp-motion')
            root.style.removeProperty('--dshwp-s')
            root.style.removeProperty('--dshwp-custom')
          }
        }, 'wallpaper-themes: stylesheet and paint')

        ctx.effect(function () {
          return ctx.locale.register(LOCALE_NS, { zh: ZH, en: EN })
        }, 'wallpaper-themes: dictionary')

        var CustomSection = createCustomSection(store, customStore, customActions)
        var MotionRow = createMotionRow(store)
        var WallpaperRow = createPickerRow(store, CustomSection, customStore, MotionRow)
        var openStore = createOpenStore()
        var paletteStore = createOpenStore()
        var WallpaperFooterAction = createFooterAction(store, openStore, customStore)
        var WallpaperPopover = createPopover(store, openStore, CustomSection, MotionRow, paletteStore)
        var WallpaperPalette = createPalette(store, customStore, paletteStore)

        ctx.slots.inject('settings.general.item', function () {
          return ctx.slots.register({
            name: 'settings.general.item',
            id: 'wallpaper-themes',
            order: 13,
            locale: LOCALE_NS,
          }, WallpaperRow)
        })

        // Sidebar foot: the action row directly above the user/account row,
        // plus its anchored popover in the shell overlay (no portal needed).
        ctx.slots.inject('sidebar.footer.action', function () {
          return ctx.slots.register({
            name: 'sidebar.footer.action',
            id: 'wallpaper-themes',
            order: 5,
            locale: LOCALE_NS,
          }, WallpaperFooterAction)
        })
        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({
            name: 'shell.overlay',
            id: 'wallpaper-themes-popover',
            order: 30,
            locale: LOCALE_NS,
          }, WallpaperPopover)
        })
        // Bottom-right colour palette: a separate tool, not a gallery entry.
        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({
            name: 'shell.overlay',
            id: 'wallpaper-themes-palette',
            order: 31,
            locale: LOCALE_NS,
          }, WallpaperPalette)
        })

        void refreshCustom()
      },
    }

    //#endregion plugin
  },
})











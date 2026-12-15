# FutureWeather.sg

Localized weather files for Singapore: the online viewer, the weather files it
serves, and the workflow that produced them. Maintained by the
[City Syntax Lab](https://www.citysyntax.io), National University of Singapore.

**Website: https://city-syntax.github.io/FutureWeather.sg/**

**Archive of this repository:** Zenodo, https://doi.org/10.5281/zenodo.25234994 (all
versions; version 1.0.0 is https://doi.org/10.5281/zenodo.25234995). The citation
metadata are in [`CITATION.cff`](CITATION.cff).

The dataset holds EnergyPlus weather (EPW) files for the 332 subzones of
Singapore (Master Plan 2019 boundaries) under seven climate scenarios:
1995-2014, and 2040-2059 and 2080-2099 under SSP1-2.6, SSP2-4.5 and SSP5-8.5.
That is 2324 files, 8760 hours each. For 274 subzones the files are downscaled
to street-canyon scale with the urban canopy model UT&C; the other 58 keep the
forcing of the 2-km regional climate data (see the category of each subzone on
the website).

## Contents

| Folder | Content | Size |
|--------|---------|------|
| `docs/` | the website (static, no build step); GitHub Pages publishes this folder | 0.90 GB |
| `docs/epw/` | the 2324 EPW files, one zip per file: `<id>/<id>_<scenario>_TCanyon.epw.zip` | 315 MB |
| `docs/npz16/` | three canyon-model series per subzone and scenario, read by the "pre/post downscaling" chart | 113 MB |
| `docs/figures/` | per-subzone figures: canyon abstraction, input maps, diurnal cycles of the seven scenarios | 451 MB |
| `docs/data/` | summaries read by the map and the charts; `mss_raw/` holds fields of the 2-km grid | 25 MB |
| `data/npz16/` | full canyon-model output: 16 hourly series for 274 subzones x 7 scenarios | 720 MB |
| `workflow/` | the downscaling workflow (Python and MATLAB) | 1 MB |
| `tools/` | `build_site_data.py`, which derives `docs/epw` and `docs/npz16`; `fetch_utc.py`, which fetches the UT&C source for the workflow | |

Cloning downloads about 1.6 GB. To get only the weather files, use the website
or the figshare record below.

## Getting the weather files

- **On the website.** Double-click a subzone to download one scenario (`.epw`)
  or all seven (`.zip`); select several subzones and use "Download selected
  EPW" for one zip with a folder per subzone. The files are read from
  `docs/epw/` and unpacked in the browser, nothing is sent to a server.
- **The complete set in one file.** `SG_MSS_downscaled_EPW.zip` (315 MB,
  4.3 GB unpacked) at figshare: https://doi.org/10.6084/m9.figshare.35005411.
  "Download all EPW" on the website links to this file.
- **From this repository.** Every file in `docs/epw/` is an ordinary zip that
  holds one EPW file.

The files in `docs/epw/` are the files of version 5 of the figshare record:
`tools/build_site_data.py` copies the compressed stream of each file out of the
figshare archive (MD5 `9ec307a26e77189cac4df401116571b8`) into its own zip
without recompressing it, and its `check` command confirms that all 2324 zips
unpack to the published files (same CRC-32).

File names follow `<id>_<scenario>_TCanyon.epw`, where `<id>` is the number and
name of the subzone (`000_DEPOT_ROAD`) and `<scenario>` is one of

```
hist_1995_2014
mid_2040_2059_ssp126   mid_2040_2059_ssp245   mid_2040_2059_ssp585
end_2080_2099_ssp126   end_2080_2099_ssp245   end_2080_2099_ssp585
```

## Canyon-model output (`data/npz16`)

One NumPy `.npz` file per downscaled subzone and scenario
(`<id>__<scenario>.npz`, 1918 files), each with 16 series of 8760 hourly values
(`float32`):

| Series | Content |
|--------|---------|
| `TCanyon`, `T2m` | canyon air temperature and 2 m air temperature (K) |
| `RH_canyon`, `q_canyon` | canyon relative humidity (0-1) and specific humidity (kg/kg) |
| `u_Hcan` | wind speed at canyon height (m/s) |
| `Qf_canyon` | anthropogenic heat (W/m2) |
| `H_canyon`, `LE_canyon` | sensible and latent heat flux of the canyon (W/m2) |
| `LE_ground`, `LE_ground_imp`, `LE_ground_bare`, `LE_ground_veg`, `LTE_ground_veg` | latent heat of the ground: total, impervious, bare, vegetated, and transpiration of the ground vegetation (W/m2) |
| `LE_tree`, `LE_tree_int`, `LTE_tree` | latent heat of the trees: total, evaporation of intercepted water, and transpiration (W/m2) |

`docs/npz16/` holds the same files reduced to `TCanyon`, `Qf_canyon` and
`LE_canyon`, the three series the website draws.

## Downscaling workflow (`workflow/`)

`workflow/` is a copy of
https://github.com/Shawnzhang7829/Localized-weather-Data-Downscaling-Workflow
at commit `a0a9d80` (release v1.0.0 is archived at
https://doi.org/10.5281/zenodo.25036131). See
[`workflow/README.md`](workflow/README.md) for the four steps, the
anthropogenic heat module and how to run the NUS example.

The UT&C source code is third-party code and is not included. Fetch it from
its authors' repository (https://github.com/NaikaMeili/UTC_ModelCode) with

```
python tools/fetch_utc.py
```

which downloads the commit the published weather files were produced with
(`b7c4c06`, 28 June 2024) and copies the contents of its `UTC_Model/` folder
into `workflow/UTC_Model/` without overwriting a file of this repository. The
fetched code stays under the terms of its authors and is kept out of version
control by `workflow/.gitignore`.

## Where the parts come from

| Part | Source | State |
|------|--------|-------|
| `docs/` (site code, figures, summaries) | https://github.com/Shawnzhang7829/FutureWeather.sg | commit `8635385` |
| `docs/js/online.js`, `docs/data/manifest.json` | changed here: the site reads and serves the EPW files of `docs/epw/` instead of linking to figshare for every download | |
| `docs/epw/` | figshare record `10.6084/m9.figshare.35005411`, version 5 | split per file, not recompressed |
| `data/npz16/` | https://github.com/Shawnzhang7829/FutureWeather.sg-data | commit `ce9dc14` |
| `workflow/` | https://github.com/Shawnzhang7829/Localized-weather-Data-Downscaling-Workflow | commit `a0a9d80` |

The reduced weather binaries of `FutureWeather.sg-data` (`epw/*.bin`, four
variables for the charts) are not carried over: the charts of this site read
the EPW files themselves.

## Data and attribution

- **Dataset.** The weather files are published at figshare:
  https://doi.org/10.6084/m9.figshare.35005411 (CC BY 4.0). Please cite the
  dataset when you use the files.
- **Climate forcing.** This work acknowledges the Centre for Climate Research
  Singapore, National Environment Agency for producing Singapore's Third
  National Climate Change Study (V3) and making the data available for use,
  which is shared under the terms of the Singapore Open Data Licence version
  1.0, https://data.gov.sg/open-data-licence.
- **Subzone boundaries.** Master Plan 2019 subzone boundaries of the Urban
  Redevelopment Authority, from data.gov.sg.
- **Canyon model.** Urban Tethys-Chloris (UT&C) by Naika Meili, Simone Fatichi
  and co-authors, https://doi.org/10.5194/gmd-13-335-2020.

The website loads MapLibre GL JS, Apache ECharts and JSZip from public CDNs and
base-map tiles from third-party providers; these are not part of this
repository and keep their own terms.

The site and the files are a research product. They are not an official
product of the agencies named above and are not endorsed by them.

## License

The code (`docs/index.html`, `docs/css/`, `docs/js/`, `workflow/`, `tools/`) is
released under the MIT License, see [`LICENSE`](LICENSE). The weather files,
the canyon-model output, the figures and the data summaries are provided under
CC BY 4.0, like the dataset itself.

# Spatial View of Serbia – GIS Course Project

Course project for **Spatial Information Systems** (Faculty of Technical Sciences, University of Novi Sad, master's studies).
A **React + OpenLayers** web application that combines data from multiple sources on a single map:

- base maps: **OpenStreetMap**, **Google Maps** (Map Tiles API) and **Yandex** (EPSG:3395)
- custom layers served by **GeoServer** (WMS/WFS):
  - shapefiles: country border, municipalities, rivers, protected areas
  - **PostGIS**: churches and monasteries (`verski_objekti` table)

## Features

- base map switcher and layer toggles with opacity control
- legend (WMS GetLegendGraphic) and attribute popup (GetFeatureInfo)
- filter churches and monasteries by type and century (CQL_FILTER)
- choropleth map of municipalities by population (SLD)
- spatial query: objects within a radius around a point (WFS GetFeature + INTERSECTS)
- distance and area measurement (geodesic, `ol/sphere`)
- show my location and search for objects around it (`ol/Geolocation`)

## Getting started

Requirements: Node.js, GeoServer on `localhost:8080` with a `pis` workspace, and PostgreSQL + PostGIS.

```bash
npm install
cp .env.example .env.local   # then add your Google Maps API key
npm run dev
```

The app runs at `http://localhost:5173`. Requests to `/geoserver` go through the Vite proxy
to `localhost:8080` (to avoid CORS issues).

GeoServer SLD styles are in the `geoserver-stilovi/` folder.

## Project structure

```
src/
  App.jsx              map setup, effects and handlers
  components/          side panel, spatial query, measurement, my location
  map/                 layers, WFS query, measurement, geolocation
geoserver-stilovi/     SLD styles
```

Author: Stefan Cvetković

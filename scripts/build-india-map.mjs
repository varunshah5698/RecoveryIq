import fs from "node:fs";
import * as topojson from "topojson-client";
import { geoMercator, geoPath } from "d3-geo";

const topo = JSON.parse(fs.readFileSync(new URL("./india.topo.json", import.meta.url)));
const geo = topojson.feature(topo, topo.objects.india);

const width = 620;
const height = 700;
const projection = geoMercator().fitExtent(
  [[18, 18], [width - 18, height - 18]],
  { type: "FeatureCollection", features: geo.features.filter((f) => f.properties?.name) }
);
const path = geoPath(projection);

const fixes = {
  "Arunanchal Pradesh": "Arunachal Pradesh",
  "Dadara & Nagar Havelli": "Dadra & Nagar Haveli",
  "Andaman & Nicobar Island": "Andaman & Nicobar",
  "NCT of Delhi": "Delhi",
  "Jammu & Kashmir": "Jammu & Kashmir",
};

const states = geo.features
  .filter((f) => f.properties?.name)
  .map((f) => {
    const raw = f.properties.name;
    return {
      id: raw.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, ""),
      name: fixes[raw] || raw,
      d: path(f) || "",
    };
  })
  .filter((s) => s.d.length > 20);

const cities = [
  ["Mumbai", 19.076, 72.8777], ["Thane", 19.2183, 72.9781], ["Pune", 18.5204, 73.8567],
  ["Nagpur", 21.1458, 79.0882], ["Delhi", 28.6139, 77.209], ["Noida", 28.5355, 77.391],
  ["Gurugram", 28.4595, 77.0266], ["Jaipur", 26.9124, 75.7873], ["Bengaluru", 12.9716, 77.5946],
  ["Mysuru", 12.2958, 76.6394], ["Hyderabad", 17.385, 78.4867], ["Chennai", 13.0827, 80.2707],
  ["Kolkata", 22.5726, 88.3639], ["Lucknow", 26.8467, 80.9462], ["Ahmedabad", 23.0225, 72.5714],
  ["Surat", 21.1702, 72.8311], ["Bhopal", 23.2599, 77.4126], ["Kochi", 9.9312, 76.2673],
  ["Chandigarh", 30.7333, 76.7794], ["Patna", 25.5941, 85.1376],
].map(([name, lat, lng]) => {
  const [x, y] = projection([lng, lat]);
  return { name, x: +x.toFixed(1), y: +y.toFixed(1) };
});

fs.writeFileSync(
  new URL("../src/data/india-map.json", import.meta.url),
  JSON.stringify({ width, height, states, cities })
);
console.log(`states=${states.length} cities=${cities.length} bytes=${fs.statSync(new URL("../src/data/india-map.json", import.meta.url)).size}`);

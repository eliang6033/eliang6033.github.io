import { isChinaRegionCode } from "../../data/chinaRegions";
import { isUSAStateCode } from "../../data/usaStates";
import type { ChinaRegionCode } from "../../types/chinaRegion";
import type { USAStateCode } from "../../types/usaState";
import type { Print } from "../cutting-room/printIndex";
import { archivePhoto } from "../cutting-room/PhotoSheets";

type Destination = ChinaRegionCode | USAStateCode | "CAN" | "DEU" | "DNK" | "FRA" | "JPN" | "NLD" | "SGP";
type Frame = [print: Print, source: number | string, lat: number, lng: number, destination: Destination];

// Rows follow the seven-column thumbnail sheets. Numbers reuse existing opening
// prints by asset ID, not position. Pins use approximate public locations.
const rolls: Frame[][] = [[
  [["Antelope Canyon", "Arizona · USA", 0.75, 49], 1, 36.86, -111.37, "US-AZ"],
  [["Nyhavn", "Copenhagen · Denmark", 1.3333, 50, "wide"], 2, 55.68, 12.59, "DNK"],
  [["Moon Bay", "Kanas · China", 0.7493, 76], 3, 48.63, 87.05, "CN-XJ"],
  [["Eiffel Tower", "Paris · France", 0.75, 24, "tall"], 4, 48.86, 2.29, "FRA"],
  [["Xilingol Grassland", "Inner Mongolia · China", 0.75, 68], 5, 43.71, 116.64, "CN-NM"],
  [["Supertree Grove", "Singapore", 1.3333, 50], 6, 1.28, 103.86, "SGP"],
  [["Nikkō", "Tochigi · Japan", 0.75, 66], 7, 36.75, 139.6, "JPN"],
  [["Inntel Hotel", "Zaandam · Netherlands", 0.75, 77], 8, 52.44, 4.82, "NLD"],
  [["Grand Prismatic Spring", "Yellowstone · USA", 0.75, 38, "hero"], 9, 44.53, -110.84, "US-WY"],
  [["Brandenburg Gate", "Berlin · Germany", 0.7498, 54], 10, 52.52, 13.38, "DEU"],
  [["Chihuly Garden and Glass", "Seattle · USA", 0.75, 36], 11, 47.62, -122.35, "US-WA"],
  [["Big Sur Coast", "California · USA", 0.75, 63], 12, 36.46, -121.93, "US-CA"],
  [["Xichun Terrace", "Yangzhou · China", 0.75, 68], 13, 32.41, 119.42, "CN-JS"],
  [["Xijiang Miao Village", "Guizhou · China", 0.75, 53], 14, 26.5, 108.17, "CN-GZ"],
  [["Columbia Icefield", "Alberta · Canada", 0.9711, 67, "wide"], 15, 52.19, -117.25, "CAN"],
  [["Sensō-ji", "Tokyo · Japan", 0.6667, 10], 16, 35.71, 139.8, "JPN"],
  [["Valley View", "Yosemite · USA", 0.75, 45], 17, 37.72, -119.66, "US-CA"],
  [["Dōtonbori", "Osaka · Japan", 0.75, 50], 18, 34.67, 135.5, "JPN"],
  [["Xuexiang", "Heilongjiang · China", 1.5, 46, "wide"], 19, 44.33, 128.2, "CN-HL"],
  [["Napa Valley", "California · USA", 0.75, 69], 20, 38.43, -122.39, "US-CA"],
  [["Kaiyuan Temple", "Quanzhou · China", 0.75, 1], 21, 24.92, 118.58, "CN-FJ"],
], [
  [["Natural Bridge", "Bryce Canyon · USA", 0.75, 58], "natural-bridge", 37.53, -112.26, "US-UT"],
  [["Königssee", "Bavaria · Germany", 1.3333, 79, "wide"], 23, 47.57, 12.99, "DEU"],
  [["Giant Wild Goose Pagoda", "Xi’an · China", 0.75, 49], 24, 34.22, 108.96, "CN-SN"],
  [["La Jolla Cove", "San Diego · USA", 0.75, 77], 25, 32.85, -117.27, "US-CA"],
  [["Canton Tower", "Guangzhou · China", 0.75, 45, "tall"], 26, 23.11, 113.32, "CN-GD"],
  [["Canadian Rockies", "Alberta · Canada", 1.5, 48, "wide"], 78, 51.4, -116.1, "CAN"],
  [["Hongyadong", "Chongqing · China", 0.7504, 58], 28, 29.57, 106.57, "CN-CQ"],
  [["The Orangery", "Versailles · France", 0.75, 81], 30, 48.8, 2.12, "FRA"],
  [["Moraine Lake", "Alberta · Canada", 0.75, 48, "hero"], 31, 51.33, -116.18, "CAN"],
  [["Yingxian Wooden Pagoda", "Shanxi · China", 0.75, 2, "tall"], 32, 39.56, 113.18, "CN-SX"],
  [["Valley of Fire", "Nevada · USA", 0.7492, 58], 33, 36.43, -114.5, "US-NV"],
  [["Kyoto", "Japan", 1.5, 50, "wide"], 34, 35, 135.77, "JPN"],
  [["Laguna Beach", "California · USA", 1.3333, 53], 76, 33.51, -117.76, "US-CA"],
  [["Sayram Lake", "Xinjiang · China", 0.75, 82], 74, 44.56, 81.02, "CN-XJ"],
  [["Forbidden City", "Beijing · China", 0.75, 33], 37, 39.92, 116.39, "CN-BJ"],
  [["State Capitol", "Sacramento · USA", 1.5, 18], 38, 38.58, -121.49, "US-CA"],
  [["Merlion Park", "Singapore", 1.3333, 87, "wide"], 39, 1.29, 103.85, "SGP"],
  [["Huangguoshu Falls", "Guizhou · China", 1.5, 61], 40, 25.99, 105.66, "CN-GZ"],
  [["Santa Cruz Mountains", "California · USA", 0.75, 48], "santa-cruz-mountains", 37.18, -122.22, "US-CA"],
], [
  [["Zaanse Schans", "Netherlands", 0.75, 50], 43, 52.47, 4.82, "NLD"],
  [["Altai Mountains", "Xinjiang · China", 1.3333, 65, "wide"], 67, 48.01, 88.35, "CN-XJ"],
  [["Urho Ghost City", "Xinjiang · China", 0.75, 59], 45, 46.12, 85.76, "CN-XJ"],
  [["Louvre · Galerie d’Apollon", "Paris · France", 0.75, 34, "tall"], 46, 48.86, 2.34, "FRA"],
  [["Central Hainan", "China", 0.75, 48], 47, 18.87, 109.67, "CN-HI"],
  [["Alviso Salt Ponds", "San Jose · USA", 0.75, 69], "alviso-salt-ponds", 37.43, -121.98, "US-CA"],
  [["Canadian Rockies", "Alberta · Canada", 0.75, 45], 49, 51.4, -116.1, "CAN"],
  [["Grant Grove", "Kings Canyon · USA", 0.75, 73, "tall"], 54, 36.75, -118.97, "US-CA"],
  [["Lower Falls", "Yellowstone · USA", 1.5, 46, "hero"], 51, 44.72, -110.49, "US-WY"],
  [["Hemu Village", "Xinjiang · China", 0.75, 55], "hemu-village", 48.58, 87.43, "CN-XJ"],
  [["River Spree", "Berlin · Germany", 0.75, 50], 53, 52.52, 13.39, "DEU"],
  [["Osaka", "Japan", 1.5, 43, "wide"], 55, 34.69, 135.53, "JPN"],
  [["Rime Forest", "Heilongjiang · China", 1.4995, 55, "wide"], "rime-forest", 44.46, 128.23, "CN-HL"],
  [["Zion National Park", "Utah · USA", 0.75, 73], 58, 37.21, -112.93, "US-UT"],
  [["League of Legends Worlds 2026", "Allen, Texas · USA", 1.3333, 53, "wide"], 59, 33.13, -96.65, "US-TX"],
  [["Merced Wildlife Refuge", "California · USA", 0.75, 52], 60, 37.17, -120.61, "US-CA"],
  [["Altay", "Xinjiang · China", 0.75, 68], "altay", 47.83, 88.13, "CN-XJ"],
  [["Guozigou Bridge", "Xinjiang · China", 0.75, 79], 62, 44.49, 81.13, "CN-XJ"],
  [["Hearst Castle", "San Simeon · USA", 0.75, 40], 63, 35.69, -121.17, "US-CA"],
], [
  [["Gurbantünggüt Desert", "Xinjiang · China", 0.75, 61], "gurbantunggut-desert", 45.26, 87.41, "CN-XJ"],
  [["Canadian Rockies", "Alberta · Canada", 1.4995, 48, "wide"], "icefields-valley", 52.2, -117.19, "CAN"],
  [["Tiananmen Square", "Beijing · China", 0.8431, 62], 66, 39.9, 116.39, "CN-BJ"],
  [["Palace of Versailles", "France", 1.3333, 45, "wide"], 82, 48.8, 2.13, "FRA"],
  [["Haikou", "Hainan · China", 0.75, 55], 36, 20.01, 110.24, "CN-HI"],
  [["Solvang", "California · USA", 0.95, 22], 69, 34.59, -120.14, "US-CA"],
  [["Museum of Pop Culture", "Seattle · USA", 0.75, 68], "museum-of-pop-culture", 47.62, -122.35, "US-WA"],
  [["Tunnel View", "Yosemite · USA", 0.75, 39, "hero"], "tunnel-view", 37.72, -119.68, "US-CA"],
  [["Kanas Lake", "Xinjiang · China", 0.75, 56], "kanas-lake", 48.72, 86.99, "CN-XJ"],
  [["Shutian Pavilion", "Wuxi · China", 0.75, 12, "tall"], 41, 31.53, 120.22, "CN-JS"],
  [["Old Faithful", "Yellowstone · USA", 1.5, 47], 73, 44.46, -110.83, "US-WY"],
  [["Kongens Nytorv", "Copenhagen · Denmark", 1.3333, 57, "hero"], 88, 55.68, 12.59, "DNK"],
  [["Castello di Amorosa", "Napa Valley · USA", 1.5, 54, "wide"], 57, 38.56, -122.54, "US-CA"],
  [["Torrey Pines", "San Diego · USA", 0.75, 55], "torrey-pines", 32.89, -117.25, "US-CA"],
  [["Guozigou Valley", "Xinjiang · China", 0.75, 68], "guozigou-valley", 44.5, 81.13, "CN-XJ"],
  [["Qinling Mountains", "Shaanxi · China", 0.75, 52], "qinling-maples", 33.89, 108.64, "CN-SN"],
  [["Berchtesgaden", "Bavaria · Germany", 0.75, 51], 81, 47.52, 12.98, "DEU"],
  [["Hakone Gardens", "Saratoga · USA", 0.7492, 42], 84, 37.25, -122.04, "US-CA"],
], [
  [["Trocadéro Gardens", "Paris · France", 0.75, 47, "tall"], 85, 48.86, 2.29, "FRA"],
  [["Snow Country", "Heilongjiang · China", 0.7492, 38], 86, 44.46, 128.23, "CN-HL"],
  [["Mammoth Hot Springs", "Yellowstone · USA", 1.4995, 53, "wide"], "mammoth-hot-springs", 44.97, -110.7, "US-WY"],
  [["Zaanstad City Hall", "Zaandam · Netherlands", 0.75, 60], "zaanstad-city-hall", 52.44, 4.81, "NLD"],
  [["Fish Viewing Pavilion", "Kanas · China", 0.75, 63], "fish-viewing-pavilion", 48.73, 86.99, "CN-XJ"],
  [["Bryce Canyon", "Utah · USA", 0.75, 65, "hero"], "bryce-canyon", 37.62, -112.17, "US-UT"],
  [["Fuji Foothills", "Yamanashi · Japan", 0.75, 52], 22, 35.46, 138.83, "JPN"],
  [["FIFA World Cup 2026", "Santa Clara · USA", 1.3333, 55, "wide"], "fifa-world-cup-2026", 37.4, -121.97, "US-CA"],
  [["Gefion Fountain", "Copenhagen · Denmark", 0.75, 37], 108, 55.69, 12.6, "DNK"],
  [["Merced River", "Yosemite · USA", 0.75, 50, "hero"], "merced-river", 37.74, -119.59, "US-CA"],
  [["Dushanzi Canyon", "Xinjiang · China", 0.75, 63], 79, 44.16, 84.75, "CN-XJ"],
  [["Seattle Aquarium", "Washington · USA", 0.75, 44], "seattle-aquarium", 47.61, -122.34, "US-WA"],
  [["Icefields Parkway", "Alberta · Canada", 1.4995, 55, "wide"], "icefields-parkway", 52.2, -117.2, "CAN"],
  [["Point Lobos", "Carmel · USA", 0.75, 64], "point-lobos", 36.52, -121.95, "US-CA"],
  [["Reichstag Building", "Berlin · Germany", 1, 49], "reichstag-building", 52.52, 13.38, "DEU"],
  [["Qinling Mountains", "Shaanxi · China", 0.75, 45], "qinling-mountains", 33.89, 108.64, "CN-SN"],
  [["Louvre · Mona Lisa", "Paris · France", 0.75, 76], "louvre-mona-lisa", 48.86, 2.34, "FRA"],
  [["Napa Valley", "California · USA", 0.8244, 72], "napa-valley", 38.43, -122.39, "US-CA"],
], [
  [["Night Safari", "Singapore", 0.75, 57], "night-safari", 1.4, 103.79, "SGP"],
  [["Grand Canyon of the Yellowstone", "Wyoming · USA", 1.4995, 46, "wide"], "grand-canyon-of-the-yellowstone", 44.73, -110.47, "US-WY"],
  [["Hans Christian Andersen", "Copenhagen · Denmark", 0.75, 50], 75, 55.68, 12.57, "DNK"],
  [["Hemu River", "Xinjiang · China", 0.75, 57], 94, 48.58, 87.44, "CN-XJ"],
  [["Lower Yosemite Fall", "California · USA", 0.75, 42, "tall"], "lower-yosemite-fall", 37.75, -119.6, "US-CA"],
  [["Xuexiang Highlands", "Heilongjiang · China", 1.3333, 48, "wide"], "xuexiang-highlands", 44.36, 128.18, "CN-HL"],
  [["Chihuly Glass", "Seattle · USA", 0.75, 55], "chihuly", 47.62, -122.35, "US-WA"],
  [["Soquel", "California · USA", 0.75, 55], 42, 37.01, -121.93, "US-CA"],
  [["Musée d’Orsay", "Paris · France", 0.75, 54, "hero"], 101, 48.86, 2.33, "FRA"],
  [["Seattle Art Museum", "Washington · USA", 0.75, 50, "tall"], 72, 47.61, -122.34, "US-WA"],
  [["Wolong Bay", "Kanas · China", 0.75, 60, "hero"], "wolong-bay", 48.62, 87.05, "CN-XJ"],
  [["West Thumb Geyser Basin", "Yellowstone · USA", 1.5, 56], 90, 44.42, -110.57, "US-WY"],
  [["Ōwakudani", "Hakone · Japan", 0.75, 54], 35, 35.24, 139.02, "JPN"],
  [["San Bernardino Mountains", "California · USA", 1.4995, 50, "wide"], "san-bernardino-mountains", 34.23, -116.92, "US-CA"],
  [["Pacific Grove", "California · USA", 0.75, 56], "pacific-grove", 36.62, -121.91, "US-CA"],
  [["Norris Geyser Basin", "Yellowstone · USA", 0.75, 52], "norris-geyser-basin", 44.73, -110.7, "US-WY"],
  [["Castle Courtyard", "Napa Valley · USA", 0.75, 60], "castle-courtyard", 38.56, -122.54, "US-CA"],
], [
  [["Tian Shan", "Xinjiang · China", 0.75, 65], "tian-shan", 43.86, 88.1, "CN-XJ"],
  [["Boulder Bay", "Big Bear Lake · USA", 1.5, 48, "wide"], 65, 34.24, -116.96, "US-CA"],
  [["Upper Geyser Basin", "Yellowstone · USA", 0.75, 65], "upper-geyser-basin", 44.46, -110.85, "US-WY"],
  [["The Seine", "Paris · France", 0.75, 54, "tall"], "the-seine", 48.86, 2.3, "FRA"],
  [["Heilongjiang", "China", 1.4995, 52, "wide"], "heilongjiang", 44.45, 128.22, "CN-HL"],
  [["Santa Cruz Redwoods", "California · USA", 0.75, 36, "tall"], "santa-cruz-redwoods", 37.17, -122.22, "US-CA"],
  [["Zion", "Utah · USA", 1.3333, 54], "zion", 37.22, -112.89, "US-UT"],
  [["Half Dome", "Yosemite · USA", 0.75, 43, "hero"], "half-dome", 37.74, -119.59, "US-CA"],
  [["Athabasca Glacier", "Alberta · Canada", 0.75, 50], "glacier-ice", 52.19, -117.25, "CAN"],
  [["Morgan Hill", "California · USA", 0.75, 62], 50, 37.19, -121.73, "US-CA"],
  [["Altai Foothills", "Xinjiang · China", 0.75, 56], 89, 48.39, 87.68, "CN-XJ"],
  [["La Jolla", "San Diego · USA", 0.75, 48], "la-jolla", 32.85, -117.28, "US-CA"],
  [["Yellowstone", "Wyoming · USA", 1.4995, 55, "wide"], "yellowstone-river", 44.66, -110.47, "US-WY"],
  [["Carmel Bay", "California · USA", 0.75, 48], 99, 36.52, -121.93, "US-CA"],
  [["Merced Wetlands", "California · USA", 0.75, 62], "merced-birds", 37.17, -120.61, "US-CA"],
  [["Western Hainan", "China", 1.3333, 52], "western-hainan", 19.08, 109.08, "CN-HI"],
  [["Canadian Rockies", "Alberta · Canada", 1.4995, 48, "wide"], "rockies-lake", 51.18, -115.57, "CAN"],
  [["Milpitas", "California · USA", 1.3333, 60, "wide"], 56, 37.42, -121.93, "US-CA"],
]];

const frames = rolls.flat();
// Use the province/state recorded with the frame, not a point-in-polygon
// guess from rounded coordinates near a coastline or border.
export const photoPlaces = frames.map(([, , lat, lng, destination]) => {
  if (isChinaRegionCode(destination)) return { lat, lng, country: "CHN" as const, region: destination };
  if (isUSAStateCode(destination)) return { lat, lng, country: "USA" as const, region: destination };
  return { lat, lng, country: destination, region: null };
});
export type PhotoPlace = typeof photoPlaces[number];

export const favoriteFrames = {
  sheets: rolls.map(roll => roll.map(([print]) => print)),
  sheetUrl: (page: number) => `/favorite-frames/roll-${page + 1}.webp`,
  imageUrl(index: number) {
    const source = frames[index][1];
    return typeof source === "number" ? archivePhoto(source) : `/favorite-frames/${source}.webp`;
  },
};

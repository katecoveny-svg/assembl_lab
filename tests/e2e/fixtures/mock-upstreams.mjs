// Deterministic network route mocks for opaque-box Tier 1 & Tier 2 resilience tests.

export const PONSONBY_COORDS = {
  lat: -36.854,
  lon: 174.748,
  address: '14 Ponsonby Road, Ponsonby, Auckland',
};

export const PONSONBY_PARCEL_GEOJSON = {
  type: 'FeatureCollection',
  layer: '50772',
  source: 'mock-linz',
  features: [
    {
      type: 'Feature',
      properties: { id: 5077201, appellation: 'Lot 2 DP 18421', calc_area: 685 },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [174.74785, -36.85412],
            [174.74815, -36.85412],
            [174.74815, -36.85388],
            [174.74785, -36.85388],
            [174.74785, -36.85412],
          ],
        ],
      },
    },
  ],
};

export const PONSONBY_BUILDINGS_GEOJSON = {
  type: 'FeatureCollection',
  layer: '101290',
  source: 'mock-linz',
  features: [
    {
      type: 'Feature',
      properties: { building_id: 1012901, name: 'Mock Timber Dwelling' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [174.74792, -36.85406],
            [174.74805, -36.85406],
            [174.74805, -36.85394],
            [174.74792, -36.85394],
            [174.74792, -36.85406],
          ],
        ],
      },
    },
  ],
};

export async function installLandscapeHappyMocks(page) {
  await page.route('**/nominatim.openstreetmap.org/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          lat: String(PONSONBY_COORDS.lat),
          lon: String(PONSONBY_COORDS.lon),
          display_name: PONSONBY_COORDS.address,
        },
      ]),
    });
  });

  await page.route('**/api.open-meteo.com/v1/elevation**', async (route) => {
    const samples = Array.from({ length: 25 }, (_, i) => 42.5 + Math.sin(i * 0.4) * 1.4);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ elevation: samples }),
    });
  });

  await page.route('**/api/linz**', async (route) => {
    const url = new URL(route.request().url());
    const layer = url.searchParams.get('layer');
    const payload = layer === '101290' ? PONSONBY_BUILDINGS_GEOJSON : PONSONBY_PARCEL_GEOJSON;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(payload),
    });
  });

  await page.route('**/api/live/**', async (route) => {
    const url = new URL(route.request().url());
    const feeds = url.searchParams.get('feeds') || '';
    if (feeds.includes('address')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          feeds: {
            address: {
              id: 'address',
              status: 'ok',
              values: {
                matches: [
                  {
                    address: PONSONBY_COORDS.address,
                    suburb: 'Ponsonby',
                    town: 'Auckland',
                    lat: PONSONBY_COORDS.lat,
                    lon: PONSONBY_COORDS.lon,
                  },
                ],
                more: false,
              },
            },
          },
        }),
      });
      return;
    }
    await route.continue();
  });
}

export async function installLandscapeFailureMocks(page, { status = 500 } = {}) {
  await page.route('**/nominatim.openstreetmap.org/**', (route) => route.fulfill({ status, body: '{"error":"upstream down"}' }));
  await page.route('**/api.open-meteo.com/**', (route) => route.fulfill({ status, body: '{"error":"upstream down"}' }));
  await page.route('**/api/linz**', (route) => route.fulfill({ status, body: '{"error":"linz down"}' }));
  await page.route('**/api/live/**', (route) => route.fulfill({ status, body: '{"error":"live down"}' }));
  await page.route('**/api/garden-site**', (route) => route.fulfill({ status, body: '{"error":"garden-site down"}' }));
}

export async function installRoofSolarAddressMocks(page, { status = 200 } = {}) {
  await page.route('**/api/live/**feeds=address**', async (route) => {
    if (status >= 400) {
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ error: 'Upstream unavailable' }) });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        feeds: {
          address: {
            id: 'address',
            status: 'ok',
            values: {
              matches: [
                {
                  address: "Old St Paul's, 34 Mulgrave Street, Thorndon, Wellington",
                  suburb: 'Thorndon',
                  town: 'Wellington',
                  lat: -41.276389,
                  lon: 174.780278,
                },
              ],
              more: false,
            },
          },
        },
      }),
    });
  });
}

export async function installAucklandLiveMocks(page, { mode = 'live' } = {}) {
  const nowSec = Math.round(Date.now() / 1000);
  if (mode === 'live') {
    await page.route('**/functions/v1/bus-positions**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          fetchedAt: new Date().toISOString(),
          vehicles: [
            { vehicle_id: '22726', route_id: 'NX1-203', trip_id: 'mock-nx1', latitude: -36.8442, longitude: 174.7675, bearing: 145, speed: 32, timestamp: nowSec },
            { vehicle_id: '59116', route_id: 'S-C-201', trip_id: 'mock-train', latitude: -36.8449, longitude: 174.7681, bearing: 90, speed: 20, timestamp: nowSec },
            { vehicle_id: '512004511', route_id: 'MTIA-209', trip_id: 'mock-ferry', latitude: -36.8421, longitude: 174.7679, bearing: 45, speed: 15, timestamp: nowSec },
          ],
        }),
      })
    );
    await page.route('**/functions/v1/at-live**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          fetchedAt: new Date().toISOString(),
          tripUpdates: { entity: [] },
          alerts: { entity: [] },
        }),
      })
    );
  }
}

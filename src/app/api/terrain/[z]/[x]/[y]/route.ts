const MAX_ZOOM = 14;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ z: string; x: string; y: string }> }
) {
  const { z, x, y } = await params;
  const zoom = Number(z);
  const tileX = Number(x);
  const tileY = Number(y);

  const valid =
    Number.isInteger(zoom) &&
    Number.isInteger(tileX) &&
    Number.isInteger(tileY) &&
    zoom >= 0 &&
    zoom <= MAX_ZOOM &&
    tileX >= 0 &&
    tileY >= 0 &&
    tileX < 2 ** zoom &&
    tileY < 2 ** zoom;

  if (!valid) {
    return new Response("Invalid terrain tile.", { status: 400 });
  }

  const upstream = await fetch(
    `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${zoom}/${tileX}/${tileY}.png`,
    { next: { revalidate: 86_400 } }
  );

  if (!upstream.ok || !upstream.body) {
    return new Response("Terrain tile unavailable.", {
      status: upstream.status === 404 ? 404 : 502,
    });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "image/png",
      "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
    },
  });
}

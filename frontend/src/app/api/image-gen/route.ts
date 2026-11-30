import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * Free 16:9 YouTube Thumbnail & Storyboard AI Image Generator (zero API key required).
 * Uses Pollinations Flux / Turbo endpoints with automatic fallback.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      prompt?: string;
      seed?: number;
    };

    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      return NextResponse.json(
        { success: false, message: 'Prompt bo\'sh bo\'lmasligi kerak' },
        { status: 400 }
      );
    }

    const seed = body.seed ?? Math.floor(Math.random() * 1_000_000);
    const encoded = encodeURIComponent(prompt);

    const urls = [
      `https://image.pollinations.ai/prompt/${encoded}?width=1280&height=720&seed=${seed}&nologo=true&model=flux`,
      `https://image.pollinations.ai/prompt/${encoded}?width=1280&height=720&seed=${seed}&nologo=true`,
    ];

    for (const url of urls) {
      try {
        const res = await fetch(url, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          },
          signal: AbortSignal.timeout(25000),
        });
        if (!res.ok) continue;
        const contentType = res.headers.get('content-type') || 'image/jpeg';
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.byteLength > 1024) {
          const dataUrl = `data:${contentType};base64,${buf.toString('base64')}`;
          return NextResponse.json({
            success: true,
            data: {
              imageUrl: dataUrl,
              mimeType: contentType,
              size: buf.byteLength,
            },
          });
        }
      } catch {
        // try next URL
      }
    }

    return NextResponse.json(
      { success: false, message: 'Rasm serveri javob bermadi, qayta urinib ko\'ring' },
      { status: 502 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Rasm yaratishda xatolik';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

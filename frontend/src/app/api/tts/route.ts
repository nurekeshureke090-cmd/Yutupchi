import { NextRequest, NextResponse } from 'next/server';
import { Communicate } from 'edge-tts-universal';

export const runtime = 'nodejs';
export const maxDuration = 60;

export interface VoiceDef {
  id: string;
  name: string;
  gender: 'Male' | 'Female';
  description: string;
  pollyVoice?: string;
  googleTl?: string;
}

export const FREE_TTS_LANGUAGES: Record<
  'uz' | 'en' | 'ru' | 'es',
  { name: string; voices: VoiceDef[] }
> = {
  uz: {
    name: "O'zbekcha",
    voices: [
      {
        id: 'uz-UZ-MadinaNeural',
        name: 'Madina (Neural)',
        gender: 'Female',
        description: "O'zbekcha, tabiiy ayol ovozi",
        googleTl: 'uz',
      },
      {
        id: 'uz-UZ-SardorNeural',
        name: 'Sardor (Neural)',
        gender: 'Male',
        description: "O'zbekcha, chuqur erkak ovozi",
        googleTl: 'uz',
      },
    ],
  },
  en: {
    name: 'English',
    voices: [
      {
        id: 'en-US-ChristopherNeural',
        name: 'Christopher (Narrator)',
        gender: 'Male',
        description: 'US, erkak, hikoyachi / kino',
        pollyVoice: 'Matthew',
        googleTl: 'en-US',
      },
      {
        id: 'en-US-EmmaMultilingualNeural',
        name: 'Emma (Multilingual)',
        gender: 'Female',
        description: 'US, ayol, tabiiy multilingual',
        pollyVoice: 'Joanna',
        googleTl: 'en-US',
      },
      {
        id: 'en-US-GuyNeural',
        name: 'Guy (Deep)',
        gender: 'Male',
        description: 'US, erkak, iliq va jiddiy',
        pollyVoice: 'Joey',
        googleTl: 'en-US',
      },
      {
        id: 'en-US-AriaNeural',
        name: 'Aria (Studio)',
        gender: 'Female',
        description: 'US, ayol, professional studiya',
        pollyVoice: 'Salli',
        googleTl: 'en-US',
      },
      {
        id: 'en-GB-RyanNeural',
        name: 'Ryan (British)',
        gender: 'Male',
        description: 'UK, Britaniya erkak ovozi',
        pollyVoice: 'Brian',
        googleTl: 'en-GB',
      },
    ],
  },
  ru: {
    name: 'Русский',
    voices: [
      {
        id: 'ru-RU-DmitryNeural',
        name: 'Dmitry (Диктор)',
        gender: 'Male',
        description: 'RU, erkak, chuqur hikoyachi',
        pollyVoice: 'Maxim',
        googleTl: 'ru',
      },
      {
        id: 'ru-RU-SvetlanaNeural',
        name: 'Svetlana (Естественный)',
        gender: 'Female',
        description: 'RU, ayol, tabiiy',
        pollyVoice: 'Tatyana',
        googleTl: 'ru',
      },
      {
        id: 'ru-RU-DariyaNeural',
        name: 'Dariya (Студия)',
        gender: 'Female',
        description: 'RU, ayol, yosh va aniq',
        pollyVoice: 'Tatyana',
        googleTl: 'ru',
      },
    ],
  },
  es: {
    name: 'Español',
    voices: [
      {
        id: 'es-ES-AlvaroNeural',
        name: 'Alvaro (Narrador)',
        gender: 'Male',
        description: 'ES, erkak, chuqur ovoz',
        pollyVoice: 'Enrique',
        googleTl: 'es-ES',
      },
      {
        id: 'es-ES-ElviraNeural',
        name: 'Elvira (Natural)',
        gender: 'Female',
        description: 'ES, ayol, tabiiy',
        pollyVoice: 'Conchita',
        googleTl: 'es-ES',
      },
      {
        id: 'es-MX-DaliaNeural',
        name: 'Dalia (México)',
        gender: 'Female',
        description: 'MX, ayol, Lotin Amerikasi',
        pollyVoice: 'Mia',
        googleTl: 'es-MX',
      },
    ],
  },
};

const DEMO_SAMPLES: Record<'uz' | 'en' | 'ru' | 'es', string> = {
  uz: "Salom! Bu NurAuto studiyasining yangi bepul ovoz generatori. Men sizning YouTube videolaringiz uchun ssenariylarni tabiiy va ravon o'qib bera olaman.",
  en: 'Hello! This is the new free voice generator for NurAuto Studio. I can narrate your YouTube scripts with natural, dramatic intonation.',
  ru: 'Здравствуйте! Это новый бесплатный генератор голоса студии NurAuto. Я озвучу ваш сценарий для YouTube с естественной и выразительной интонацией.',
  es: '¡Hola! Este es el nuevo generador de voz gratuito de NurAuto Studio. Puedo narrar tus guiones de YouTube con una entonación natural y dramática.',
};

function splitIntoSentences(text: string, maxLen: number): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const parts: string[] = [];
  const rawSentences = cleaned.split(/(?<=[.!?।;:\n])\s+/);
  let current = '';

  for (const sentence of rawSentences) {
    if (!sentence) continue;
    if (sentence.length > maxLen) {
      if (current.trim()) {
        parts.push(current.trim());
        current = '';
      }
      // Split long clause by words
      const words = sentence.split(' ');
      let sub = '';
      for (const word of words) {
        if ((sub + ' ' + word).trim().length > maxLen) {
          if (sub.trim()) parts.push(sub.trim());
          sub = word;
        } else {
          sub = sub ? `${sub} ${word}` : word;
        }
      }
      if (sub.trim()) current = sub.trim();
    } else if ((current + ' ' + sentence).trim().length > maxLen) {
      if (current.trim()) parts.push(current.trim());
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

function findVoiceDef(voiceId: string, lang: string): VoiceDef {
  for (const group of Object.values(FREE_TTS_LANGUAGES)) {
    const found = group.voices.find((v) => v.id === voiceId);
    if (found) return found;
  }
  const fallbackLang = (lang in FREE_TTS_LANGUAGES ? lang : 'uz') as keyof typeof FREE_TTS_LANGUAGES;
  return FREE_TTS_LANGUAGES[fallbackLang].voices[0]!;
}

/**
 * Engine 1: Microsoft Edge Neural TTS (edge-tts-universal)
 */
async function tryEdgeNeuralTts(
  text: string,
  voice: string,
  options: { rate?: string; volume?: string; pitch?: string }
): Promise<{ buffer: Buffer; chunks: number }> {
  const chunks = splitIntoSentences(text, 1200);
  const buffers: Buffer[] = [];

  for (const chunk of chunks) {
    const chunkBuf = await Promise.race<Buffer>([
      (async () => {
        const comm = new Communicate(chunk, {
          voice,
          rate: options.rate || '+0%',
          volume: options.volume || '+0%',
          pitch: options.pitch || '+0Hz',
        });
        const parts: Buffer[] = [];
        for await (const msg of comm.stream()) {
          if (msg.type === 'audio' && msg.data) {
            parts.push(Buffer.from(msg.data));
          }
        }
        if (parts.length === 0) {
          throw new Error('Edge TTS returned empty audio');
        }
        return Buffer.concat(parts);
      })(),
      new Promise<Buffer>((_, reject) =>
        setTimeout(() => reject(new Error('Edge TTS timeout')), 7000)
      ),
    ]);
    buffers.push(chunkBuf);
  }

  return { buffer: Buffer.concat(buffers), chunks: chunks.length };
}

/**
 * Engine 2: StreamElements Free AWS Polly TTS (supports distinct male/female voices)
 */
async function tryStreamElementsPollyTts(
  text: string,
  pollyVoice: string
): Promise<{ buffer: Buffer; chunks: number }> {
  const chunks = splitIntoSentences(text, 260);
  const buffers: Buffer[] = [];

  for (const chunk of chunks) {
    const url = `https://api.streamelements.com/kappa/v2/speech?voice=${encodeURIComponent(
      pollyVoice
    )}&text=${encodeURIComponent(chunk)}`;

    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      throw new Error(`StreamElements HTTP ${res.status}`);
    }
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 256) {
      throw new Error('StreamElements returned empty audio');
    }
    buffers.push(Buffer.from(arr));
  }

  return { buffer: Buffer.concat(buffers), chunks: chunks.length };
}

/**
 * Engine 3: Google Translate Free TTS (supports uz, en-US, en-GB, ru, es-ES, es-MX)
 */
async function tryGoogleTranslateTts(
  text: string,
  tl: string,
  slow = false
): Promise<{ buffer: Buffer; chunks: number }> {
  const chunks = splitIntoSentences(text, 175);
  const buffers: Buffer[] = [];
  const speed = slow ? '0.3' : '1';

  for (const chunk of chunks) {
    const endpoints = [
      `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(
        tl
      )}&ttsspeed=${speed}&q=${encodeURIComponent(chunk)}`,
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(
        tl
      )}&ttsspeed=${speed}&q=${encodeURIComponent(chunk)}`,
    ];

    let gotChunk: Buffer | null = null;
    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Referer: 'https://translate.google.com/',
          },
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        if (arr.byteLength > 200) {
          gotChunk = Buffer.from(arr);
          break;
        }
      } catch {
        // try next endpoint
      }
    }

    if (!gotChunk) {
      throw new Error(`Google TTS failed for tl=${tl}`);
    }
    buffers.push(gotChunk);
  }

  return { buffer: Buffer.concat(buffers), chunks: chunks.length };
}

/**
 * Multi-engine synthesis cascade:
 * 1) Edge Neural TTS -> 2) StreamElements Polly (if voice has pollyVoice) -> 3) Google Free TTS
 */
async function synthesizeMultiEngine(
  text: string,
  voiceId: string,
  language: string,
  options: { rate?: string; volume?: string; pitch?: string } = {}
): Promise<{ buffer: Buffer; chunks: number; engine: string }> {
  const voiceDef = findVoiceDef(voiceId, language);

  // 1. Try Microsoft Edge Neural TTS
  try {
    const res = await tryEdgeNeuralTts(text, voiceDef.id, options);
    return { ...res, engine: 'edge-neural' };
  } catch {
    // Fall through to backup free engines
  }

  // 2. Try StreamElements Polly if available for this language/voice
  if (voiceDef.pollyVoice) {
    try {
      const res = await tryStreamElementsPollyTts(text, voiceDef.pollyVoice);
      return { ...res, engine: 'polly-free' };
    } catch {
      // Fall through to Google Translate TTS
    }
  }

  // 3. Try Google Translate Free TTS (supports uz, en, ru, es)
  const slow = options.rate ? parseInt(options.rate, 10) <= -20 : false;
  const tl = voiceDef.googleTl || language || 'uz';
  try {
    const res = await tryGoogleTranslateTts(text, tl, slow);
    return { ...res, engine: 'google-tts' };
  } catch {
    // If regional code like en-GB failed, retry bare language code
    const bareLang = tl.split('-')[0] || 'en';
    const res = await tryGoogleTranslateTts(text, bareLang, slow);
    return { ...res, engine: 'google-tts' };
  }
}

export async function GET() {
  return NextResponse.json({
    success: true,
    data: FREE_TTS_LANGUAGES,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: 'demo' | 'part' | 'script';
      voice?: string;
      language?: 'uz' | 'en' | 'ru' | 'es';
      text?: string;
      part?: number;
      script?: {
        title?: string;
        structure?: Array<{ part: number; content?: string; audio?: string }>;
      };
      rate?: string;
      volume?: string;
      pitch?: string;
    };

    const language = body.language && body.language in FREE_TTS_LANGUAGES ? body.language : 'uz';
    const voice = body.voice || FREE_TTS_LANGUAGES[language].voices[0]!.id;
    const prosody = {
      rate: body.rate || '+0%',
      volume: body.volume || '+0%',
      pitch: body.pitch || '+0Hz',
    };

    // Single voice preview / demo
    if (body.action === 'demo' || (!body.action && !body.script && body.part === undefined)) {
      const sampleText = (body.text || '').trim() || DEMO_SAMPLES[language] || DEMO_SAMPLES.uz;
      const { buffer, chunks, engine } = await synthesizeMultiEngine(
        sampleText,
        voice,
        language,
        prosody
      );
      const dataUrl = `data:audio/mpeg;base64,${buffer.toString('base64')}`;

      return NextResponse.json({
        success: true,
        data: {
          filePath: `tts-demo-${voice}.mp3`,
          audioUrl: dataUrl,
          size: buffer.length,
          chunks,
          engine,
        },
      });
    }

    // Single script part synthesis (fast, progress-friendly)
    if (body.action === 'part') {
      const partNum = body.part ?? 1;
      const text = (body.text || '').trim();
      if (!text) {
        return NextResponse.json(
          { success: false, message: 'Part text is empty' },
          { status: 400 }
        );
      }

      const { buffer, chunks, engine } = await synthesizeMultiEngine(
        text,
        voice,
        language,
        prosody
      );
      const dataUrl = `data:audio/mpeg;base64,${buffer.toString('base64')}`;

      return NextResponse.json({
        success: true,
        data: {
          part: partNum,
          text,
          voice,
          language,
          audioPath: `tts-part-${partNum}.mp3`,
          audioUrl: dataUrl,
          format: 'mp3',
          size: buffer.length,
          chunks,
          engine,
        },
      });
    }

    // Full script synthesis
    const structure = body.script?.structure ?? [];
    const parts = [];
    let totalSize = 0;

    for (const item of structure) {
      const contentText = (item.content || '').trim();
      const audioText = (item.audio || '').trim();
      const narration = contentText.length >= audioText.length ? contentText : audioText;
      if (!narration) continue;

      const { buffer, chunks } = await synthesizeMultiEngine(
        narration,
        voice,
        language,
        prosody
      );
      const dataUrl = `data:audio/mpeg;base64,${buffer.toString('base64')}`;
      totalSize += buffer.length;

      parts.push({
        part: item.part,
        text: narration,
        voice,
        language,
        audioPath: `tts-part-${item.part}.mp3`,
        audioUrl: dataUrl,
        format: 'mp3',
        size: buffer.length,
        chunks,
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        parts,
        totalParts: parts.length,
        totalSize,
        language,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TTS xatosi yuz berdi';
    return NextResponse.json(
      { success: false, message },
      { status: 500 }
    );
  }
}

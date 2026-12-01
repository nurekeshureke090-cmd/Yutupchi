import { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import { AuthService } from './auth.service.js';
import { isGuestModeEnabled } from './guest-mode.js';
import { logger } from '../../utils/logger.js';
import { config } from '../../config/index.js';
import { getDatabaseSafe } from '../../database/resilient.js';

export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  googleAuth = (_req: Request, res: Response): void => {
    res.status(200).json({
      message: 'Google authentication endpoint - redirect to /auth/google',
    });
  };

  googleCallback = (req: Request, res: Response): void => {
    const user = (req as any).user;
    
    if (!user) {
      const errorMessage = (req.query as any).error || 'authentication_failed';
      res.redirect(`${config.frontendUrl}/login?error=${errorMessage}`);
      return;
    }

    this.authService.createSession(user.id)
      .then(({ accessToken, refreshToken }) => {
        // Cookie 1 yil saqlanadi — brauzer 100 marta yopilsa ham login so'ralmaydi
        const rememberDays = 365;
        res.cookie('refreshToken', refreshToken, {
          httpOnly: true,
          secure: !config.isDevelopment,
          sameSite: 'lax',
          maxAge: rememberDays * 24 * 60 * 60 * 1000,
          path: '/auth/refresh',
        });

        // Frontend mavjud — token bilan to'g'ridan-to'g'ri yo'naltiramiz
        const redirectUrl = `${config.frontendUrl}/auth/callback?token=${accessToken}`;
        res.redirect(redirectUrl);
      })
      .catch((error) => {
        logger.error('Google callback error:', error);
        res.redirect(`${config.frontendUrl}/login?error=authentication_failed`);
      });
  };

  /**
   * GET /auth/dev-login?key=...
   *
   * Google'siz test kirishi. Faqat DEV_LOGIN_KEY env o'zgaruvchisi
   * o'rnatilgan bo'lsa ishlaydi — aks holda endpoint umuman yo'q (404).
   * Tekshirish tugagach DEV_LOGIN_KEY ni .env dan olib tashlang.
   */
  devLogin = (req: Request, res: Response): void => {
    const expected = process.env.DEV_LOGIN_KEY ?? '';

    // Kalit o'rnatilmagan — endpoint mavjud emasdek javob beramiz
    if (!expected) {
      res.status(404).json({ success: false, message: 'Not found' });
      return;
    }

    const provided = String((req.query as any).key ?? '');

    // Uzunliklar teng bo'lmasa timingSafeEqual xato beradi — avval tekshiramiz
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    const ok = a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!ok) {
      logger.warn('Dev login rejected', { ip: req.ip });
      res.status(404).json({ success: false, message: 'Not found' });
      return;
    }

    const TEST_EMAIL = 'test@nurauto.local';
    const TEST_GOOGLE_ID = 'dev-login-test-user';

    this.authService.findUserByGoogleId(TEST_GOOGLE_ID)
      .then((existing) =>
        existing ??
        this.authService.createUser({
          googleId: TEST_GOOGLE_ID,
          email: TEST_EMAIL,
          name: 'Test foydalanuvchi',
          avatar: null,
        })
      )
      .then((user) => this.authService.createSession(user.id))
      .then(({ accessToken, refreshToken }) => {
        logger.warn('Dev login used — Google bypass', { ip: req.ip });

        res.cookie('refreshToken', refreshToken, {
          httpOnly: true,
          secure: !config.isDevelopment,
          sameSite: 'lax',
          maxAge: 365 * 24 * 60 * 60 * 1000,
          path: '/auth/refresh',
        });

        res.redirect(`${config.frontendUrl}/auth/callback?token=${accessToken}`);
      })
      .catch((error) => {
        logger.error('Dev login error:', error);
        res.redirect(`${config.frontendUrl}/login?error=dev_login_failed`);
      });
  };

  /**
   * POST /auth/guest
   *
   * Login'siz kirish. GUEST_MODE=true bo'lsa ishlaydi — Google oynasi
   * umuman ko'rsatilmaydi, frontend o'zi shu yerdan token oladi.
   *
   * DIQQAT: yoqilgan bo'lsa, serverga yeta olgan HAR KIM to'liq kirish
   * huquqiga ega bo'ladi. Faqat localhost yoki yopiq serverda yoqing.
   */
  guestLogin = (_req: Request, res: Response): void => {
    // Yagona manba: guest-mode.ts (GUEST_MODE=false bo'lmasa — yoqilgan).
    // Avval bu yerda `GUEST_MODE !== 'true'` qattiq tekshirilardi va env
    // bo'sh/qo'yilmagan holatda 404 qaytarardi — Google olib tashlangach
    // kirishning boshqa yo'li qolmagan edi. Endi mantiq bitta joyda.
    if (!isGuestModeEnabled()) {
      res.status(404).json({
        success: false,
        message: "Mehmon rejimi o'chirilgan (GUEST_MODE=false)",
      });
      return;
    }

    const GUEST_GOOGLE_ID = 'guest-user';

    /**
     * Mehmon sessiyasi.
     *
     * Ikki yo'l:
     *  1. Ma'lumotlar bazasi bor — haqiqiy foydalanuvchi + sessiya (refresh-cookie ishlaydi)
     *  2. Baza yo'q (Vercel serverless) — stateless JWT. Token o'zi yetarli, baza kerak emas.
     *
     * MUHIM: 2-yo'l HECH QACHON yiqilmasligi kerak. Avval `run()` butunlay try/catch
     * ichida emas edi va kutilmagan xato 500 bo'lib, foydalanuvchi ilovaga kira olmasdi
     * (chunki Google olib tashlangan — boshqa kirish yo'li yo'q). Endi oxirgi chora
     * sifatida stateless token qaytariladi.
     */
    const run = async (): Promise<{ accessToken: string; refreshToken: string }> => {
      let db: ReturnType<typeof getDatabaseSafe> = null;
      try {
        db = getDatabaseSafe();
      } catch {
        db = null;
      }

      if (!db) {
        logger.warn('GUEST_MODE: baza yo\'q — stateless mehmon tokeni berildi');
        return this.authService.createStatelessGuestSession();
      }

      try {
        const existing = await this.authService.findUserByGoogleId(GUEST_GOOGLE_ID);
        const user =
          existing ??
          (await this.authService.createUser({
            googleId: GUEST_GOOGLE_ID,
            email: 'guest@nurauto.local',
            name: 'Mehmon',
            avatar: null,
          }));
        return await this.authService.createSession(user.id);
      } catch (error) {
        logger.warn('GUEST_MODE: baza xatosi — stateless mehmon tokeni berildi', {
          error: error instanceof Error ? error.message : String(error),
        });
        return this.authService.createStatelessGuestSession();
      }
    };

    run()
      .then(({ accessToken, refreshToken }) => {
        res.cookie('refreshToken', refreshToken, {
          httpOnly: true,
          secure: !config.isDevelopment,
          sameSite: 'lax',
          maxAge: 365 * 24 * 60 * 60 * 1000,
          path: '/auth/refresh',
        });

        res.status(200).json({ success: true, data: { accessToken } });
      })
      .catch((error) => {
        logger.error('Guest login error:', error);
        // Oxirgi chora: stateless token. Baza/JWT muammosi bo'lsa ham kirish ochiladi.
        try {
          const { accessToken, refreshToken } = this.authService.createStatelessGuestSession();
          res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: !config.isDevelopment,
            sameSite: 'lax',
            maxAge: 365 * 24 * 60 * 60 * 1000,
            path: '/auth/refresh',
          });
          res.status(200).json({ success: true, data: { accessToken } });
          return;
        } catch (fallbackError) {
          const msg = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
          res.status(500).json({
            success: false,
            message: `Mehmon sessiyasi yaratilmadi: ${msg}`,
          });
        }
      });
  };

  getMe = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const user = (req as any).user;
      
      if (!user) {
        res.status(401).json({
          success: false,
          message: 'Not authenticated',
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatar: user.avatar,
          googleId: user.googleId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  refreshToken = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const refreshToken = req.cookies.refreshToken;

      if (!refreshToken) {
        res.status(401).json({
          success: false,
          message: 'Refresh token not found',
        });
        return;
      }

      this.authService.refreshAccessToken(refreshToken)
        .then((tokens) => {
          if (!tokens) {
            res.clearCookie('refreshToken', {
              path: '/auth/refresh',
            });
            res.status(401).json({
              success: false,
              message: 'Invalid or expired refresh token',
            });
            return;
          }

          res.cookie('refreshToken', tokens.refreshToken, {
            httpOnly: true,
            secure: !config.isDevelopment,
            sameSite: 'lax',
            maxAge: 365 * 24 * 60 * 60 * 1000,
            path: '/auth/refresh',
          });

          res.status(200).json({
            success: true,
            data: {
              accessToken: tokens.accessToken,
            },
          });
        })
        .catch((error) => {
          next(error);
        });
    } catch (error) {
      next(error);
    }
  };

  logout = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const refreshToken = req.cookies.refreshToken;

      if (refreshToken) {
        this.authService.deleteSession(refreshToken)
          .then(() => {
            res.clearCookie('refreshToken', {
              path: '/auth/refresh',
            });
            res.status(200).json({
              success: true,
              message: 'Logged out successfully',
            });
          })
          .catch((error) => {
            next(error);
          });
      } else {
        res.clearCookie('refreshToken', {
          path: '/auth/refresh',
        });
        res.status(200).json({
          success: true,
          message: 'Logged out successfully',
        });
      }
    } catch (error) {
      next(error);
    }
  };
}
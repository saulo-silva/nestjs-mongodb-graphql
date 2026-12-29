import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import { isProduction } from '../env';
import { authConfig, SESSION_COOKIE, SESSION_SECONDS } from './auth.config';
import { LoginInput } from './login.input';
import { Public } from './public.decorator';

// Compara hashes de tamanho fixo em tempo constante.
function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: isProduction(),
  path: '/',
});

@Controller('auth')
export class AuthController {
  constructor(private jwtService: JwtService) {}

  @Public()
  @Post('login')
  @HttpCode(204)
  async login(
    @Body() { username, password }: LoginInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const config = authConfig();
    const userOk = safeEqual(username, config.user);
    const passwordOk = safeEqual(password, config.password);
    if (!userOk || !passwordOk) {
      throw new UnauthorizedException('Usuário ou senha inválidos');
    }

    const token = await this.jwtService.signAsync({ sub: config.user });
    response.cookie(SESSION_COOKIE, token, {
      ...cookieOptions(),
      maxAge: SESSION_SECONDS * 1000,
    });
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(SESSION_COOKIE, cookieOptions());
  }

  @Get('me')
  me() {
    return { authenticated: true };
  }
}

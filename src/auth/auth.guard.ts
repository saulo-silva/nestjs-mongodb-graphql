import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { JwtService } from '@nestjs/jwt';
import { parseCookie } from 'cookie';
import type { Request } from 'express';
import {
  credentialFingerprint,
  safeEqual,
  SESSION_COOKIE,
} from './auth.config';
import { IS_PUBLIC } from './public.decorator';

// Guard global: tudo exige sessão, exceto o que for marcado com @Public().
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwtService: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request: Request =
      context.getType<string>() === 'graphql'
        ? GqlExecutionContext.create(context).getContext().req
        : context.switchToHttp().getRequest();

    const token = parseCookie(request.headers.cookie ?? '')[SESSION_COOKIE];
    if (!token) throw new UnauthorizedException();

    try {
      const { cred } = await this.jwtService.verifyAsync<{ cred?: string }>(
        token,
        { algorithms: ['HS256'] },
      );
      if (!safeEqual(cred ?? '', credentialFingerprint())) {
        throw new UnauthorizedException();
      }
    } catch {
      throw new UnauthorizedException();
    }
    return true;
  }
}

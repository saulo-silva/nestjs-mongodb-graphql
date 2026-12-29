import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { join } from 'node:path';
import { isProduction, trustProxy } from './env';

// Camada HTTP de segurança, compartilhada entre a aplicação e os testes e2e.
export function configureApp(app: NestExpressApplication): void {
  const production = isProduction();
  // O limite de requisições usa req.ip, que atrás de um proxy depende disto.
  app.set('trust proxy', trustProxy());
  const secureHeaders = helmet({
    contentSecurityPolicy: {
      directives: { upgradeInsecureRequests: production ? [] : null },
    },
    strictTransportSecurity: production,
  });
  // Em desenvolvimento, a CSP bloquearia a IDE do GraphQL.
  const devGraphqlHeaders = helmet({
    contentSecurityPolicy: false,
    strictTransportSecurity: false,
  });
  app.use((req, res, next) =>
    !production && req.path === '/graphql'
      ? devGraphqlHeaders(req, res, next)
      : secureHeaders(req, res, next),
  );

  const limit = (max: number) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: max,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    });
  app.use('/auth/login', limit(10));
  app.use('/graphql', limit(300));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useStaticAssets(join(process.cwd(), 'public'));
}

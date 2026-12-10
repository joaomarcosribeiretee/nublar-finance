import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { corsOrigin } from './common/cors';
import { ValidationMessageFilter } from './common/validation-message.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.useGlobalFilters(new ValidationMessageFilter());
  app.enableCors({
    origin: corsOrigin(),
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept-Language'],
  });

  const port = Number(process.env.PORT ?? 3333);
  await app.listen(port);
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});

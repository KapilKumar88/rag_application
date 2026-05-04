import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { VersioningType } from '@nestjs/common';

import { AppModule } from './app.module';
import appConfig from './config/app.config';

import type { ConfigType } from '@nestjs/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);

  app.enableCors({
    origin: config.ALLOWED_ORIGINS,
    credentials: true,
  });
  app.setGlobalPrefix(config.API_PREFIX);
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: config.API_VERSION,
  });

  if (config.SWAGGER_ENABLED) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle(config.APP_NAME)
      .setDescription(config.APP_DESCRIPTION ?? 'RAG Assistant API')
      .setVersion(config.API_VERSION)
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup(`${config.API_PREFIX}/docs`, app, document);
  }

  await app.listen(config.PORT);
}
void bootstrap();

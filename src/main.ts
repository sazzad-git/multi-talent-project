// external imports
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import express from 'express';
import * as path from 'path';
// import express from 'express';
// internal imports
import { AppModule } from './app.module';
import appConfig from './config/app.config';
import { CustomExceptionFilter } from './common/exception/custom-exception.filter';
import { SojebStorage } from './common/lib/Disk/SojebStorage';
import { FileUploadExceptionFilter } from './common/exception/multer-exception.filter';
import { PrismaExceptionFilter } from './common/exception/prisma-exception-filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });

  // Handle raw body for webhooks
  // app.use('/payment/stripe/webhook', express.raw({ type: 'application/json' }));

  app.setGlobalPrefix('api');
  // app.enableCors({
  //   origin: 'http://localhost:3000',
  //   credentials: true,
  //   methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  //   allowedHeaders: 'Content-Type, Authorization, Range',
  //   exposedHeaders: 'Content-Range, Accept-Ranges',
  // });

  app.enableCors({
    origin: [
      'https://palomazo.io',
      'https://www.palomazo.io',
      'https://admin.palomazo.io',
      'https://www.admin.palomazo.io',
      'http://palomazo.io',
      'http://admin.palomazo.io',
      'http://localhost:3000',
      'http://localhost:3001',
      // '*'
    ],
    // credentials: true,
    // methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    // allowedHeaders: [
    //   'Content-Type',
    //   "Authorization",
    //   'accept',
    // ],
  });

  // app.use(helmet());

  // app.use((req, res, next) => {
  //   res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
  //   res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  //   res.setHeader('Cross-Origin-Embedder-Policy', 'unsafe-none');
  //   next();
  // });

  app.useStaticAssets(path.join(process.cwd(), 'public'), {
    index: false,
    prefix: '/public',
  });

  app.useStaticAssets(path.join(process.cwd(), 'public/storage'), {
    index: false,
    prefix: '/storage',
  });
  // app.enableCors({
  //   origin: 'http://localhost:3000',
  //   credentials: true,
  //   methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  //   allowedHeaders: 'Content-Type, Authorization, Range',
  //   exposedHeaders: 'Content-Range, Accept-Ranges',
  // });
  app.use(
    helmet({
      crossOriginResourcePolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  // app.use((req, res, next) => {
  //   res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
  //   res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  //   res.setHeader('Cross-Origin-Embedder-Policy', 'unsafe-none');
  //   next();
  // });
  // Enable it, if special charactrers not encoding perfectly
  // app.use((req, res, next) => {
  //   // Only force content-type for specific API routes, not Swagger or assets
  //   if (req.path.startsWith('/api') && !req.path.startsWith('/api/docs')) {
  //     res.setHeader('Content-Type', 'application/json; charset=utf-8');
  //   }
  //   next();
  // });

  app.useStaticAssets(path.join(process.cwd(), 'public'), {
    index: false,
    prefix: '/public',
  });

  app.useStaticAssets(path.join(process.cwd(), 'public/storage'), {
    index: false,
    prefix: '/storage',
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
    }),
  );
  app.useGlobalFilters(
    new FileUploadExceptionFilter(),
    new PrismaExceptionFilter(),
    new CustomExceptionFilter(),
  );

  // storage setup
  SojebStorage.config({
    driver: 's3',
    connection: {
      rootUrl: appConfig().storageUrl.rootUrl,
      publicUrl: appConfig().storageUrl.rootUrlPublic,
      // aws s3
      awsBucket: appConfig().fileSystems.s3.bucket,
      awsAccessKeyId: appConfig().fileSystems.s3.key,
      awsSecretAccessKey: appConfig().fileSystems.s3.secret,
      awsDefaultRegion: appConfig().fileSystems.s3.region,
      awsEndpoint: appConfig().fileSystems.s3.endpoint,
      minio: false,
      // google cloud storage
      gcpProjectId: appConfig().fileSystems.gcs.projectId,
      gcpKeyFile: appConfig().fileSystems.gcs.keyFile,
      gcpApiEndpoint: appConfig().fileSystems.gcs.apiEndpoint,
      gcpBucket: appConfig().fileSystems.gcs.bucket,
    },
  });

  // swagger
  const options = new DocumentBuilder()
    .setTitle(`${process.env.APP_NAME} api`)
    .setDescription(`${process.env.APP_NAME} api docs`)
    .setVersion('1.0')
    .addTag(`${process.env.APP_NAME}`)
    .addBearerAuth()
    .build();

  // const document = SwaggerModule.createDocument(app, options);
  // SwaggerModule.setup('api/docs', app, document);
  // end swagger

  await app.listen(process.env.PORT ?? 4000, '0.0.0.0');
}
bootstrap();

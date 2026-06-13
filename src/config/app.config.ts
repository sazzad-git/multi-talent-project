import * as dotenv from 'dotenv';
dotenv.config();

export default () => ({
  app: {
    name: process.env.APP_NAME,
    key: process.env.APP_KEY,
    url: process.env.APP_URL,
    client_app_url: process.env.CLIENT_APP_URL,
    client_url: process.env.CLIENT_URL,
    onboarding_refresh_url:
      process.env.ONBOARDING_REFRESH_URL ||
      `${process.env.CLIENT_URL}/stripe/onboarding/refresh`,
    onboarding_return_url:
      process.env.ONBOARDING_RETURN_URL ||
      `${process.env.CLIENT_URL}/stripe/onboarding/return`,
    google_auth_url: process.env.GOOGLE_AUTH_URL,
    port: parseInt(process.env.PORT, 10) || 3000,
    rising_talent_rating: parseFloat(process.env.RISING_TALENT_RATING) || 4.5,
    rising_talent_orders: parseInt(process.env.RISING_TALENT_ORDERS, 10) || 20,
    rising_talent_earnings:
      parseFloat(process.env.RISING_TALENT_EARNINGS) || 250,
    top_rated_rating: parseFloat(process.env.TOP_RATED_RATING) || 4.8,
    top_rated_orders: parseInt(process.env.TOP_RATED_ORDERS, 10) || 40,
    top_rated_earnings: parseFloat(process.env.TOP_RATED_EARNINGS) || 400,
    ipinfo_token: process.env.IPINFO_TOKEN || '',
  },

  fileSystems: {
    public: {},
    s3: {
      driver: 's3',
      key: process.env.AWS_ACCESS_KEY_ID,
      secret: process.env.AWS_SECRET_ACCESS_KEY,
      region: process.env.AWS_DEFAULT_REGION,
      bucket: process.env.AWS_BUCKET,
      url: process.env.AWS_URL,
      endpoint: process.env.AWS_ENDPOINT,
    },
    gcs: {
      driver: 'gcs',
      projectId: process.env.GCP_PROJECT_ID,
      keyFile: process.env.GCP_KEY_FILE,
      apiEndpoint: process.env.GCP_API_ENDPOINT,
      bucket: process.env.GCP_BUCKET,
    },
  },

  database: {
    url: process.env.DATABASE_URL,
  },

  redis: {
    host: process.env.REDIS_HOST,
    password: process.env.REDIS_PASSWORD,
    port: process.env.REDIS_PORT,
  },

  security: {
    salt: 10,
  },

  jwt: {
    secret: process.env.JWT_SECRET,
    expiry: process.env.JWT_EXPIRY,
  },

  mail: {
    host: process.env.MAIL_HOST || 'smtp.gmail.com',
    port: process.env.MAIL_PORT || 587,
    user: process.env.MAIL_USERNAME,
    password: process.env.MAIL_PASSWORD,
    from: process.env.MAIL_FROM_ADDRESS,
  },

  auth: {
    google: {
      app_id: process.env.GOOGLE_APP_ID,
      app_secret: process.env.GOOGLE_APP_SECRET,
      callback: process.env.GOOGLE_CALLBACK_URL,
    },
    apple: {
      client_id: process.env.APPLE_CLIENT_ID,
      team_id: process.env.APPLE_TEAM_ID,
      key_id: process.env.APPLE_KEY_ID,
      private_key_path: process.env.APPLE_PRIVATE_KEY_PATH,
      callback: process.env.APPLE_CALLBACK_URL,
    },
  },

  payment: {
    stripe: {
      secret_key: process.env.STRIPE_SECRET_KEY,
      webhook_secret: process.env.STRIPE_WEBHOOK_SECRET,
    },
    paypal: {
      client_id: process.env.PAYPAL_CLIENT_ID,
      secret: process.env.PAYPAL_SECRET,
      api: process.env.PAYPAL_API,
    },
  },
  webPush: {
    vapidSubject: process.env.WEB_PUSH_VAPID_SUBJECT,
    vapidPublicKey: process.env.WEB_PUSH_VAPID_PUBLIC_KEY,
    vapidPrivateKey: process.env.WEB_PUSH_VAPID_PRIVATE_KEY,
  },
  /**
   * Storage directory
   */
  storageUrl: {
    rootUrl: './public/storage/',
    rootUrlPublic: '/public/storage/',
    // storage directory
    package: 'package/',
    destination: 'destination',
    blog: 'blog/',
    avatar: 'avatar/',
    websiteInfo: 'website-info/',
    portfolio: 'portfolio/',
    // chat
    attachment: 'attachment/',
    message_attachment: 'message_attachment/',
  },

  fileUpload: {
    maxSizeInMb: parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 10,
  },

  defaultUser: {
    system: {
      username: process.env.SYSTEM_USERNAME,
      email: process.env.SYSTEM_EMAIL,
      password: process.env.SYSTEM_PASSWORD,
    },
  },
});

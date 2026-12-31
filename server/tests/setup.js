process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'taskflow-isolated-test-secret-not-for-production';
process.env.JWT_EXPIRES_IN = '1h';
process.env.MONGODB_URI = process.env.MONGODB_URI_TEST || process.env.MONGODB_TEST_URI || '';
process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const envPath = path.resolve(__dirname, '../.env');
if (!fs.existsSync(envPath)) {
  console.log('No .env file found');
  process.exit(1);
}

const config = dotenv.parse(fs.readFileSync(envPath));
console.log('OPENAI_API_KEY present:', Boolean(config.OPENAI_API_KEY), 'length:', config.OPENAI_API_KEY ? config.OPENAI_API_KEY.length : 0);
console.log('CARTESIA_API_KEY present:', Boolean(config.CARTESIA_API_KEY), 'length:', config.CARTESIA_API_KEY ? config.CARTESIA_API_KEY.length : 0);

const axios = require('axios');
require('dotenv').config();

async function testDeepgramAPI() {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  
  console.log('Testing Deepgram API...');
  console.log('API Key (first 10 chars):', apiKey ? apiKey.substring(0, 10) + '...' : 'NOT FOUND');
  
  if (!apiKey) {
    console.error('❌ DEEPGRAM_API_KEY not found in environment variables');
    return;
  }

  try {
    // Test with a simple request
    const response = await axios.post(
      'https://api.deepgram.com/v1/speak?model=aura-asteria-en&encoding=mp3',
      { text: 'Hello, this is a test.' },
      {
        headers: {
          'Authorization': `Token ${apiKey}`,
          'Content-Type': 'application/json'
        },
        responseType: 'arraybuffer',
        timeout: 10000
      }
    );
    
    console.log('✅ Success! Status:', response.status);
    console.log('✅ Audio data received, length:', response.data.length, 'bytes');
    console.log('✅ Deepgram API key is valid and working');
    
  } catch (error) {
    console.error('❌ Deepgram API Error:');
    
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Status Text:', error.response.statusText);
      console.error('Headers:', error.response.headers);
      
      if (error.response.status === 401) {
        console.error('🔑 Authentication failed - API key is invalid or expired');
        console.error('Please check your Deepgram API key in the .env file');
      } else if (error.response.status === 402) {
        console.error('💳 Payment required - Account may be out of credits');
      } else if (error.response.status === 400) {
        console.error('📝 Bad request - Check request parameters');
        console.error('Response data:', error.response.data?.toString());
      }
    } else if (error.request) {
      console.error('🌐 Network error - No response received');
      console.error('Request details:', error.request);
    } else {
      console.error('⚠️ Error:', error.message);
    }
  }
}

testDeepgramAPI();

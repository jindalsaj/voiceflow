const axios = require('axios');

async function testTTSEndpoint() {
  console.log('Testing TTS endpoint...');
  
  try {
    const response = await axios.post('http://localhost:3000/api/text-to-speech', {
      text: 'This is a test summary for the article reader.',
      model: 'aura-asteria-en',
      speed: 1.0,
      encoding: 'mp3'
    }, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });
    
    console.log('✅ TTS Endpoint Success!');
    console.log('Status:', response.status);
    console.log('Response:', {
      success: response.data.success,
      hasAudioData: !!response.data.data?.audioData,
      audioDataLength: response.data.data?.audioData?.length || 0,
      duration: response.data.data?.duration
    });
    
  } catch (error) {
    console.error('❌ TTS Endpoint Error:');
    
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Status Text:', error.response.statusText);
      console.error('Response Data:', error.response.data);
      
      if (error.response.status === 401) {
        console.error('🔑 This is the 401 error! Authentication failed in the backend.');
      }
    } else if (error.request) {
      console.error('🌐 No response received - server might not be running');
    } else {
      console.error('⚠️ Error:', error.message);
    }
  }
}

testTTSEndpoint();

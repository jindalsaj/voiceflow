const axios = require('axios');

async function testHealth() {
  console.log('Testing health endpoint...');
  
  try {
    const response = await axios.get('http://localhost:3000/health', {
      timeout: 5000
    });
    
    console.log('✅ Health endpoint working!');
    console.log('Status:', response.status);
    console.log('Data:', response.data);
    
  } catch (error) {
    console.error('❌ Health endpoint failed:');
    
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
    } else if (error.request) {
      console.error('🌐 No response - server not reachable');
      console.error('Error code:', error.code);
    } else {
      console.error('⚠️ Error:', error.message);
    }
  }
}

testHealth();

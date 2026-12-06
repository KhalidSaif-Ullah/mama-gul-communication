const readline = require('readline');

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;

    if (!input.isTTY) {
      return reject(new Error('Run directly in Terminal.'));
    }

    process.stdout.write(prompt);
    input.setRawMode(true);
    input.resume();

    let password = '';

    function onData(key) {
      const char = key.toString();

      if (char === '\u0003') {
        input.setRawMode(false);
        input.pause();
        input.removeListener('data', onData);
        reject(new Error('Cancelled.'));
      } else if (char === '\r' || char === '\n') {
        input.setRawMode(false);
        input.pause();
        input.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(password);
      } else if (char === '\u007f') {
        password = password.slice(0, -1);
      } else {
        password += char;
      }
    }

    input.on('data', onData);
  });
}

async function testRegistration() {
  try {
    const password = await askHidden('Enter a test customer password (minimum 8 characters): ');

    const response = await fetch('http://localhost:5000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'demo_customer01',
        password,
        shopName: 'Demo Mobile Shop',
        phoneNumber: '03001234567',
        city: 'Wah Cantt',
      }),
    });

    const result = await response.json();

    console.log('HTTP status:', response.status);
    console.log('Message:', result.message);

    if (response.ok) {
      console.log('Username:', result.username);
      console.log('Account status:', result.status);
      console.log('Customer UID:', result.uid);
    } else {
      console.log('Details:', result.errors || '');
    }
  } catch (error) {
    console.error('Registration test failed:', error.message);
    process.exitCode = 1;
  }
}

testRegistration();
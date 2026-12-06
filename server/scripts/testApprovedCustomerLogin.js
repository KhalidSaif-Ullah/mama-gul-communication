const readline = require('readline');

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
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

async function testLogin() {
  try {
    const password = await askHidden('Enter demo_customer01 password: ');

    const response = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'demo_customer01',
        password,
      }),
    });

    const result = await response.json();

    console.log('\nHTTP status:', response.status);
    console.log('Message:', result.message);

    if (response.ok) {
      console.log('Role:', result.role);
      console.log('Account status:', result.profile.status);
      console.log('Pricing tier:', result.profile.tier);
      console.log('Firebase custom token received:', !!result.token);
    }
  } catch (error) {
    console.error('Login test failed:', error.message);
    process.exitCode = 1;
  }
}

testLogin();
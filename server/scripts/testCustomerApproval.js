require('dotenv').config();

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

async function testApproval() {
  try {
    const password = await askHidden('Enter admin password: ');

    // Admin login
    const loginResponse = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'naruto_d_luffy',
        password,
      }),
    });

    const login = await loginResponse.json();

    if (!loginResponse.ok) {
      throw new Error(login.message || 'Admin login failed.');
    }

    // Exchange custom token for Firebase ID token
    const tokenResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: login.token,
          returnSecureToken: true,
        }),
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      throw new Error(tokenData.error?.message || 'Token exchange failed.');
    }

    // Approve test customer
    const approvalResponse = await fetch(
      `http://localhost:5000/api/admin/customers/${'SFFS2BLai5Z40i0XVZlxi31YBY42'}/approval`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenData.idToken}`,
        },
        body: JSON.stringify({
          status: 'approved',
          tier: 'retailer',
        }),
      }
    );

    const approval = await approvalResponse.json();

    console.log('\nApproval HTTP status:', approvalResponse.status);
    console.log('Message:', approval.message);
    console.log('Customer status:', approval.status);
    console.log('Pricing tier:', approval.tier);
  } catch (error) {
    console.error('\nApproval test failed:', error.message);
    process.exitCode = 1;
  }
}

testApproval();
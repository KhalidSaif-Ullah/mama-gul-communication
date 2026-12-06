require('dotenv').config();

async function askHidden(prompt) {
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

async function testAdminAccess() {
  try {
    if (!process.env.FIREBASE_API_KEY) {
      throw new Error('FIREBASE_API_KEY is missing from server/.env');
    }

    const password = await askHidden('Enter admin password: ');

    // Step 1: Admin login
    const loginResponse = await fetch(
      'http://localhost:5000/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'naruto_d_luffy',
          password,
        }),
      }
    );

    const login = await loginResponse.json();

    console.log('\nLogin HTTP status:', loginResponse.status);

    if (!loginResponse.ok) {
      throw new Error(login.message);
    }

    // Step 2: Exchange custom token for Firebase ID token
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
      throw new Error(
        tokenData.error?.message || 'Firebase token exchange failed.'
      );
    }

    console.log('Firebase ID token received:', !!tokenData.idToken);

    // Step 3: Access protected admin endpoint
    const customersResponse = await fetch(
      'http://localhost:5000/api/admin/customers/pending',
      {
        headers: {
          Authorization: `Bearer ${tokenData.idToken}`,
        },
      }
    );

    const customers = await customersResponse.json();

    console.log('\nAdmin endpoint HTTP status:', customersResponse.status);

    if (!customersResponse.ok) {
      throw new Error(customers.message);
    }

    console.log('Pending customers:', customers.count);

    customers.customers.forEach((customer) => {
      console.log('------------------------------');
      console.log('Username:', customer.username);
      console.log('Shop:', customer.shopName);
      console.log('City:', customer.city);
      console.log('Status:', customer.status);
      console.log('UID:', customer.uid);
    });

  } catch (error) {
    console.error('\nAdmin access test failed:', error.message);
    process.exitCode = 1;
  }
}

testAdminAccess();
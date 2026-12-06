
require('dotenv').config();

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

async function testCustomerManagement() {
  try {
    if (!process.env.FIREBASE_API_KEY) {
      throw new Error('FIREBASE_API_KEY is missing from server/.env');
    }

    const password = await askHidden('Enter admin password: ');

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

    const headers = {
      Authorization: `Bearer ${tokenData.idToken}`,
    };

    // Test all customers
    const listResponse = await fetch(
      'http://localhost:5000/api/admin/customers',
      { headers }
    );

    const list = await listResponse.json();

    console.log('\nALL CUSTOMERS');
    console.log('HTTP status:', listResponse.status);
    console.log('Customer count:', list.count);

    if (!listResponse.ok || !list.customers?.length) {
      throw new Error(list.message || 'No customers returned.');
    }

    const customer = list.customers.find(
      (item) => item.username === 'demo_customer01'
    );

    if (!customer) {
      throw new Error('Test customer demo_customer01 was not found.');
    }

    console.log('Test customer:', customer.username);
    console.log('Status:', customer.status);
    console.log('Internal tier:', customer.tier);

    // Test individual customer details
    const detailResponse = await fetch(
      `http://localhost:5000/api/admin/customers/${customer.uid}`,
      { headers }
    );

    const detail = await detailResponse.json();

    console.log('\nINDIVIDUAL CUSTOMER');
    console.log('HTTP status:', detailResponse.status);
    console.log('Username:', detail.customer?.username);
    console.log('Status:', detail.customer?.status);
    console.log('Internal tier:', detail.customer?.tier);

    if (!detailResponse.ok) {
      throw new Error(detail.message || 'Customer details request failed.');
    }

    console.log('\nCustomer management tests completed.');
  } catch (error) {
    console.error('\nTest failed:', error.message);
    process.exitCode = 1;
  }
}

testCustomerManagement();

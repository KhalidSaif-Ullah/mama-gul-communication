
require('dotenv').config();

const BASE_URL = 'http://localhost:5000';

function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;

    if (!input.isTTY) {
      return reject(new Error('Run this script directly in Terminal.'));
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

async function getIdToken(username, password) {
  const loginResponse = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  const login = await loginResponse.json();

  if (!loginResponse.ok) {
    throw new Error(`${username} login failed: ${login.message}`);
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
    throw new Error(tokenData.error?.message || 'Firebase token exchange failed.');
  }

  return tokenData.idToken;
}

async function testProductCatalogue() {
  try {
    if (!process.env.FIREBASE_API_KEY) {
      throw new Error('FIREBASE_API_KEY is missing from server/.env');
    }

    const adminPassword = await askHidden('Enter admin password: ');
    const adminToken = await getIdToken('naruto_d_luffy', adminPassword);

    const adminHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    };

    const productName = 'USB-C Fast Charging Cable';

    // Check whether the sample product already exists.
    const existingResponse = await fetch(
      `${BASE_URL}/api/admin/products`,
      { headers: adminHeaders }
    );

    const existingData = await existingResponse.json();

    if (!existingResponse.ok) {
      throw new Error(existingData.message || 'Could not check products.');
    }

    let product = existingData.products.find(
      (item) => item.name === productName
    );

    if (product) {
      console.log('\nSample product already exists. Reusing it.');
    } else {
      const createResponse = await fetch(`${BASE_URL}/api/admin/products`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          name: productName,
          description: 'Sample USB-C cable for catalogue testing.',
          category: 'Charging Accessories',
          imageUrl: '',
          grade: 'Standard',
          stock: 25,
          active: true,
          pricing: {
            retailer: [
              { minQty: 1, unitPrice: 300 },
              { minQty: 10, unitPrice: 280 },
            ],
            small_dealer: [
              { minQty: 1, unitPrice: 270 },
              { minQty: 10, unitPrice: 250 },
            ],
            wholesaler: [
              { minQty: 1, unitPrice: 250 },
              { minQty: 10, unitPrice: 230 },
            ],
          },
        }),
      });

      const created = await createResponse.json();

      console.log('\nPRODUCT CREATION');
      console.log('HTTP status:', createResponse.status);
      console.log('Message:', created.message);

      if (!createResponse.ok) {
        throw new Error(created.message || 'Product creation failed.');
      }

      product = {
        productId: created.productId,
        ...created.product,
      };
    }

    console.log('Product:', product.name);
    console.log('Product ID:', product.productId);
    console.log('Stock:', product.stock);

    // Customer login
    const customerPassword = await askHidden(
      '\nEnter demo_customer01 password: '
    );

    const customerToken = await getIdToken(
      'demo_customer01',
      customerPassword
    );

    // Check customer prices at quantity 1 and 10.
    for (const quantity of [1, 10]) {
      const response = await fetch(
        `${BASE_URL}/api/products?quantity=${quantity}`,
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      const result = await response.json();

      console.log(`\nCUSTOMER CATALOGUE — QUANTITY ${quantity}`);
      console.log('HTTP status:', response.status);

      if (!response.ok) {
        throw new Error(result.message || 'Customer catalogue failed.');
      }

      const item = result.products.find(
        (entry) => entry.productId === product.productId
      );

      if (!item) {
        throw new Error('Sample product was not returned to the customer.');
      }

      console.log('Product:', item.name);
      console.log('Unit price:', `PKR ${item.unitPrice}`);
      console.log('Stock:', item.stock);
      console.log('Tier field exposed:', Object.hasOwn(item, 'tier'));
      console.log('Pricing rules exposed:', Object.hasOwn(item, 'pricing'));
    }

    console.log('\nProduct catalogue tests completed.');
  } catch (error) {
    console.error('\nTest failed:', error.message);
    process.exitCode = 1;
  }
}

testProductCatalogue();

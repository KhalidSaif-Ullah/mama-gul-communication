const bcrypt = require('bcryptjs');
const { auth, db } = require('../src/config/firebaseAdmin');
const readline = require('readline');

const username = 'naruto_d_luffy';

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

async function createAdmin() {
  let firebaseUser;

  try {
    const password = await askHidden('Enter admin password (minimum 8 characters): ');

    if (password.length < 8 || password.length > 72) {
      throw new Error('Password must contain 8–72 characters.');
    }

    const usernameRef = db.collection('usernames').doc(username);
    const existing = await usernameRef.get();

    if (existing.exists) {
      throw new Error('This username is already registered.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const createdAt = new Date().toISOString();

    firebaseUser = await auth.createUser({
      displayName: 'Mama Gul Admin',
    });

    const uid = firebaseUser.uid;

    await db.runTransaction(async (transaction) => {
      const currentUsername = await transaction.get(usernameRef);

      if (currentUsername.exists) {
        throw new Error('This username was just registered.');
      }

      transaction.create(usernameRef, { uid });

      transaction.create(db.collection('credentials').doc(uid), {
        username,
        passwordHash,
        role: 'admin',
        createdAt,
      });

      transaction.create(db.collection('admins').doc(uid), {
        uid,
        username,
        role: 'admin',
        createdAt,
      });
    });

    console.log('Admin account created successfully.');
    console.log('Username:', username);
    console.log('Firebase UID:', uid);
  } catch (error) {
    if (firebaseUser) {
      await auth.deleteUser(firebaseUser.uid).catch(() => {});
    }

    console.error('Admin creation failed:', error.message);
    process.exitCode = 1;
  } finally {
    readline.clearLine(process.stdout, 0);
    process.exit();
  }
}

createAdmin();